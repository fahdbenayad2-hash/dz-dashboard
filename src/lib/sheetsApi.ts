import type { Order, OrderStatus, TrackingOrder } from '@/types';
import { parseOrderItems, itemDescription } from './orderItems';

import { classifyTrackingStatus } from './status';
import { clearCache, readCache, writeCache } from './dataCache';
import { applyBucketPatch, bucketHashes, encodeBucketHeader, type BucketPatch } from './rowBuckets';
export { classifyTrackingStatus } from './status';

type SheetRows = { c: { v: unknown; f?: string }[] | null }[];
type PublishedData = { Orders: SheetRows; Tracking: SheetRows; generation: string; completedAt: string };
let pending: Promise<PublishedData> | null = null;
let validUntil = 0;
let previous: PublishedData | null = null;
let stored: Promise<{ data: PublishedData; savedAt: Date } | null> | null = null;
// Set after a group update did not rebuild the server's data exactly: the next read asks for everything.
let bucketsBroken = false;
export function resetDataCache() { pending = null; previous = null; validUntil = 0; stored = null; bucketsBroken = false; void clearCache(); }

const valuesOf = (row: SheetRows[number]) => row.c?.map(cell => cell?.v) ?? [];
const hashCache = new WeakMap<SheetRows, string[]>();
function hashesOf(rows: SheetRows) {
  let hashes = hashCache.get(rows);
  if (!hashes) hashCache.set(rows, hashes = bucketHashes(rows.map(valuesOf)));
  return hashes;
}
function applyPatch(current: SheetRows, patch: BucketPatch): SheetRows {
  if (!patch || !Array.isArray(patch.rows) || !Array.isArray(patch.keep) || typeof patch.hashes !== 'string') throw new Error('Invalid group update');
  const sent: SheetRows = patch.rows.map(values => ({ c: (values as unknown[]).map(v => ({ v })) }));
  const rows = applyBucketPatch(current, row => row.c?.[0]?.v, sent, patch.keep);
  if (hashesOf(rows).join(',') !== patch.hashes) throw new Error('Group update mismatch');
  return rows;
}

/** Last copy saved on this device, if any. Also lets the next request ask only for changes. */
function readStoredData() {
  stored ??= readCache<PublishedData>().then(entry => {
    if (!entry || !Array.isArray(entry.data?.Orders) || !Array.isArray(entry.data?.Tracking) || typeof entry.data.generation !== 'string') return null;
    if (!previous) previous = entry.data;
    return { data: entry.data, savedAt: new Date(entry.savedAt) };
  }).catch(() => null);
  return stored;
}

export async function cachedSyncMetadata() {
  const entry = await readStoredData();
  return entry && { data: [{ completedAt: entry.data.completedAt, generation: entry.data.generation }], savedAt: entry.savedAt };
}

export async function cachedOrders() {
  const entry = await readStoredData();
  return entry && { data: parseOrders(entry.data.Orders), savedAt: entry.savedAt };
}

export async function cachedTracking() {
  const entry = await readStoredData();
  return entry && { data: parseTracking(entry.data.Tracking), savedAt: entry.savedAt };
}
export function readPublishedData(): Promise<PublishedData> {
  if (pending && Date.now() < validUntil) return pending;
  validUntil = Infinity;
  // The saved copy must be known before asking, or the server sends everything again.
  const request = readStoredData().then(() => requestData(previous, !bucketsBroken))
    .catch(async error => {
      if (!(error instanceof BucketMismatch)) throw error;
      // The group update did not rebuild the server's data exactly: fetch everything once.
      bucketsBroken = true;
      return requestData(previous, false);
    })
    .then(data => {
      if (pending === request) {
        if (previous !== data) void writeCache(data);
        previous = data;
        validUntil = Date.now() + 2000;
      }
      return data;
    }).catch(error => { if (pending === request) pending = null; throw error; });
  pending = request;
  return request;
}

class BucketMismatch extends Error {}

async function requestData(cached: PublishedData | null, useBuckets: boolean): Promise<PublishedData> {
  const headers = new Headers({ 'x-dz-format': 'rows' });
  if (cached) {
    headers.set('x-dz-version', cached.generation);
    headers.set('x-dz-delta', '1');
    if (useBuckets) headers.set('x-dz-buckets', encodeBucketHeader(hashesOf(cached.Orders), hashesOf(cached.Tracking)));
  }
  const response = await fetch('/api/data', { headers, credentials: 'same-origin', cache: 'no-store', signal: AbortSignal.timeout(180000) });
  if (response.status === 204 && cached) return cached;
  if (!response.ok) throw new Error('Sheet request failed');
  const data = await response.json();
  if (typeof data.generation !== 'string' || typeof data.completedAt !== 'string') throw new Error('Invalid sheet response');
  if (data.buckets) {
    // A new full sync: only the groups of rows that changed were sent.
    if (!cached) throw new BucketMismatch('Group update without a saved copy');
    try {
      return { Orders: applyPatch(cached.Orders, data.Orders), Tracking: applyPatch(cached.Tracking, data.Tracking), generation: data.generation, completedAt: data.completedAt };
    } catch (error) { throw new BucketMismatch(error instanceof Error ? error.message : 'Group update failed'); }
  }
  if (!Array.isArray(data.Orders) || !Array.isArray(data.Tracking)) throw new Error('Invalid sheet response');
  if (data.format === 'rows') {
    const decode = (rows: unknown[][]) => rows.map(row => ({ c: row.map(v => ({ v })) }));
    data.Orders = decode(data.Orders);
    data.Tracking = decode(data.Tracking);
  }
  if (data.delta) {
    // Only recently changed rows were sent: lay them over the copy we already hold.
    if (!cached || cached.generation.split(':')[0] !== data.base) throw new Error('Delta without matching base');
    return { Orders: mergeRows(data.Orders, cached.Orders), Tracking: mergeRows(data.Tracking, cached.Tracking), generation: data.generation, completedAt: data.completedAt };
  }
  return { Orders: data.Orders, Tracking: data.Tracking, generation: data.generation, completedAt: data.completedAt };
}
/** Newer rows first; later rows with the same order id are dropped (same rule as the server). */
export function mergeRows(recent: SheetRows, archive: SheetRows): SheetRows {
  const seen = new Set<string>();
  return recent.concat(archive).filter(row => {
    const id = String(row.c?.[0]?.v || '');
    if (!id || seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}

// Parsing thousands of rows is the costly part on phones; reuse it while the rows are unchanged.
const parsedOrders = new WeakMap<SheetRows, Order[]>();
const parsedTracking = new WeakMap<SheetRows, TrackingOrder[]>();

async function fetchSheet(sheetName: 'Orders' | 'Tracking', signal?: AbortSignal): Promise<SheetRows> {
  const data = await readPublishedData();
  signal?.throwIfAborted();
  return data[sheetName];
}

export async function fetchOrders(signal?: AbortSignal): Promise<Order[]> {
  return parseOrders(await fetchSheet('Orders', signal));
}

function parseOrders(rows: SheetRows): Order[] {
  let result = parsedOrders.get(rows);
  if (!result) parsedOrders.set(rows, result = parseOrderRows(rows));
  return result;
}

function parseOrderRows(rows: SheetRows): Order[] {
  return rows
    .reduce((acc: Order[], row: { c: { v: unknown; f?: string }[] | null }) => {
      const cells = row.c;
      if (!cells) return acc;
      const id = Number(cells[0]?.v) || 0;
      if (id <= 0) return acc;
      const items = parseOrderItems(cells[10]?.v);
      acc.push({
        id,
        date: String(cells[1]?.f || cells[1]?.v || ''),
        customer: String(cells[2]?.v || ''),
        phone: String(cells[3]?.v || ''),
        wilaya: String(cells[4]?.v || ''),
        status: String(cells[5]?.v || 'Pending') as OrderStatus,
        product: itemDescription(items, String(cells[6]?.v || '')),
        items,
        total: Number(cells[7]?.v) || 0,
        delivery: Number(cells[8]?.v) || 0,
        agent: String(cells[9]?.v || ''),
      });
      return acc;
    }, []);
}

export async function fetchTracking(signal?: AbortSignal): Promise<TrackingOrder[]> {
  return parseTracking(await fetchSheet('Tracking', signal));
}

function parseTracking(rows: SheetRows): TrackingOrder[] {
  let result = parsedTracking.get(rows);
  if (!result) parsedTracking.set(rows, result = parseTrackingRows(rows));
  return result;
}

function parseTrackingRows(rows: SheetRows): TrackingOrder[] {
  return rows
    .reduce((acc: TrackingOrder[], row: { c: { v: unknown; f?: string }[] | null }) => {
      const cells = row.c;
      if (!cells) return acc;
      // gviz columns: [0] Order ID | [1] Date | [2] Agent | [3] Customer | [4] Wilaya | [5] Tracking Status | [6] Product | [7] Total | [8] Delivery | [9] Driver
      const orderId = String(cells[0]?.v || '');
      if (!orderId) return acc;
      const rawStatus = String(cells[5]?.v || '');
      const rawDate = String(cells[1]?.f || cells[1]?.v || '');
      const parsedDate = rawDate ? new Date(rawDate) : null;
      const date = parsedDate && !isNaN(parsedDate.getTime()) ? parsedDate : null;
      const items = parseOrderItems(cells[10]?.v);
      acc.push({
        orderId,
        date,
        agent: String(cells[2]?.v || ''),
        customer: String(cells[3]?.v || ''),
        wilaya: String(cells[4]?.v || ''),
        trackingStatus: rawStatus,
        statusCategory: classifyTrackingStatus(rawStatus),
        product: itemDescription(items, String(cells[6]?.v || '')),
        items,
        total: Number(cells[7]?.v) || 0,
        delivery: Number(cells[8]?.v) || 0,
        driver: String(cells[9]?.v || ''),
      });
      return acc;
    }, []);
}
