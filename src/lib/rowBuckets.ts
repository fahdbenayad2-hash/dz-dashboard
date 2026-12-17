/**
 * Shared by the server and the browser. Rows are grouped by order id (BUCKET_IDS ids per group)
 * and each group gets a hash that does not depend on row order. When a new full sync is
 * published, the browser sends its hashes and the server sends back only the groups that differ.
 */
export const BUCKET_IDS = 200;
const MAX_BUCKET = 4000;
export type Values = readonly unknown[];
export type BucketPatch = { keep: number[]; rows: Values[]; hashes: string };

export function bucketOf(id: unknown): number {
  const n = Number(id);
  return Number.isFinite(n) && n > 0 ? Math.min(Math.floor(n / BUCKET_IDS), MAX_BUCKET) : 0;
}

function fnv(text: string) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return h >>> 0;
}

/** One short hash per group, '' for an empty one; index = group number. */
export function bucketHashes(rows: readonly Values[]): string[] {
  const sums: number[] = [], counts: number[] = [];
  for (const values of rows) {
    const k = bucketOf(values[0]);
    sums[k] = ((sums[k] ?? 0) + fnv(JSON.stringify(values))) >>> 0;
    counts[k] = (counts[k] ?? 0) + 1;
  }
  return Array.from({ length: sums.length }, (_, k) => counts[k] ? (Math.imul((sums[k] ^ Math.imul(counts[k], 0x9e3779b1)) >>> 0, 0x85ebca6b) >>> 0).toString(36) : '');
}

export function encodeBucketHeader(orders: string[], tracking: string[]) {
  return `O=${orders.join(',')};T=${tracking.join(',')}`;
}

export function parseBucketHeader(value: string | null | undefined): { Orders: string[]; Tracking: string[] } | null {
  if (!value || value.length > 24000) return null;
  const match = /^O=([0-9a-z,]*);T=([0-9a-z,]*)$/.exec(value);
  return match ? { Orders: match[1].split(','), Tracking: match[2].split(',') } : null;
}

/** Server side: the rows of every group whose hash differs from the browser's copy. */
export function bucketPatch(rows: readonly Values[], clientHashes: readonly string[]): BucketPatch {
  const hashes = bucketHashes(rows);
  const keep: number[] = [];
  hashes.forEach((hash, k) => { if (hash && hash === clientHashes[k]) keep.push(k); });
  const kept = new Set(keep);
  return { keep, rows: rows.filter(values => !kept.has(bucketOf(values[0]))), hashes: hashes.join(',') };
}

/** Browser side: kept groups from the saved copy plus the groups the server sent, newest group first. */
export function applyBucketPatch<T>(current: readonly T[], idOf: (row: T) => unknown, sent: readonly T[], keep: readonly number[]): T[] {
  const groups = new Map<number, T[]>();
  const add = (row: T) => { const k = bucketOf(idOf(row)); let g = groups.get(k); if (!g) groups.set(k, g = []); g.push(row); };
  const kept = new Set(keep);
  for (const row of current) if (kept.has(bucketOf(idOf(row)))) add(row);
  for (const row of sent) add(row);
  return [...groups.keys()].sort((a, b) => b - a).flatMap(k => groups.get(k)!);
}
