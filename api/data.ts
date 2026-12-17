import { authenticated, json } from '../server/security';
import { fetchPublishedSheets, slimItems } from '../server/sheets';
import { bucketPatch, parseBucketHeader } from '../src/lib/rowBuckets';
export const config = { runtime: 'edge' };
export default async function handler(req: Request) {
  if (req.method !== 'GET') return json({ error: 'METHOD_NOT_ALLOWED' }, 405);
  if (!await authenticated(req)) return json({ error: 'UNAUTHORIZED' }, 401);
  try {
    const data = await fetchPublishedSheets(req.headers.get('x-vercel-oidc-token') || undefined, req.headers.get('x-dz-version') || undefined, req.headers.get('x-dz-delta') === '1');
    if (!data) return new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });
    if (req.headers.get('x-dz-format') !== 'rows') return json(data);
    // Column 10 = product items; only the fields the dashboard reads are sent.
    const compact = (rows: typeof data.Orders) => rows.map(row => row.c?.map((cell, i) => (i === 10 ? slimItems(cell.v) : cell.v)));
    const orders = compact(data.Orders) as unknown[][], tracking = compact(data.Tracking) as unknown[][];
    // A new full sync: a browser that sent its group hashes gets only the groups that changed.
    const known = 'delta' in data ? null : parseBucketHeader(req.headers.get('x-dz-buckets'));
    if (known) return json({ generation: data.generation, completedAt: data.completedAt, format: 'rows', buckets: true, Orders: bucketPatch(orders, known.Orders), Tracking: bucketPatch(tracking, known.Tracking) });
    return json({ ...data, format: 'rows', Orders: orders, Tracking: tracking });
  } catch (error) {
    const reason = error instanceof Error ? error.message : '';
    const code = /^(SHEETS_[A-Z_]+|OIDC_TOKEN_REQUIRED|GENERATION_CHANGED_RETRY|NO_COMPLETED_GENERATION)$/.test(reason)
      ? reason : error instanceof Error && error.name === 'TimeoutError' ? 'SOURCE_TIMEOUT' : 'SOURCE_UNAVAILABLE';
    console.error('Dashboard read failed', code);
    return json({ error: code }, 503);
  }
}
