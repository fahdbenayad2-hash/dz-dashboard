import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bucketPatch, parseBucketHeader } from '../rowBuckets';

vi.mock('../dataCache', () => ({ readCache: async () => null, writeCache: async () => {}, clearCache: async () => {} }));

const rows = (n: number, status: (id: number) => string) => Array.from({ length: n }, (_, i) => [n - i, '2026-12-01', 'Alger', status(n - i)]);
const v1 = { O: rows(800, () => 'Livré'), T: rows(600, () => 'Livré') };
const v2 = { O: rows(800, id => (id === 790 ? 'Retour' : 'Livré')), T: rows(601, () => 'Livré') };
const asValues = (r: { c: { v: unknown }[] | null }[]) => r.map(row => row.c!.map(c => c.v));
let now = 1_000_000;

beforeEach(() => { vi.spyOn(Date, 'now').mockImplementation(() => now); });
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('full sync by groups', () => {
  it('rebuilds the new sync from the changed groups only, and falls back to a full read on mismatch', async () => {
    const api = await import('../sheetsApi');
    const calls: { buckets: string | null; size: number }[] = [];
    let corrupt = false;
    vi.stubGlobal('fetch', async (_: string, init: RequestInit) => {
      const headers = new Headers(init.headers);
      const known = parseBucketHeader(headers.get('x-dz-buckets'));
      const version = headers.get('x-dz-version');
      let body: unknown;
      if (!version) body = { generation: 'g1', completedAt: '2026-12-17T10:00:00Z', format: 'rows', Orders: v1.O, Tracking: v1.T };
      else if (known) {
        const O = bucketPatch(v2.O, known.Orders), T = bucketPatch(v2.T, known.Tracking);
        if (corrupt) O.hashes = 'zzz';
        body = { generation: 'g2', completedAt: '2026-12-17T12:00:00Z', format: 'rows', buckets: true, Orders: O, Tracking: T };
      } else body = { generation: 'g2', completedAt: '2026-12-17T12:00:00Z', format: 'rows', Orders: v2.O, Tracking: v2.T };
      const text = JSON.stringify(body);
      calls.push({ buckets: headers.get('x-dz-buckets'), size: text.length });
      return new Response(text, { status: 200 });
    });

    const first = await api.readPublishedData();
    expect(asValues(first.Orders)).toHaveLength(800);

    now += 5000;
    const second = await api.readPublishedData();
    expect(second.generation).toBe('g2');
    expect(asValues(second.Orders).map(String).sort()).toEqual(v2.O.map(String).sort());
    expect(asValues(second.Tracking).map(String).sort()).toEqual(v2.T.map(String).sort());
    expect(calls[1].buckets).toBeTruthy();
    expect(calls[1].size).toBeLessThan(calls[0].size / 3);

    // A broken update must never be shown: the app asks again for everything.
    api.resetDataCache();
    now += 5000;
    await api.readPublishedData();
    corrupt = true;
    v2.O[0] = [800, '2026-12-01', 'Alger', 'Nouveau'];
    now += 5000;
    const third = await api.readPublishedData();
    expect(asValues(third.Orders).map(String).sort()).toEqual(v2.O.map(String).sort());
    expect(calls.at(-1)!.buckets).toBeNull();
  });
});
