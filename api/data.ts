import { authenticated, json } from '../server/security';
import { fetchPublishedSheets, slimItems } from '../server/sheets';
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
    return json({ ...data, format: 'rows', Orders: compact(data.Orders), Tracking: compact(data.Tracking) });
  } catch (error) {
    const reason = error instanceof Error ? error.message : '';
    const code = /^(SHEETS_[A-Z_]+|OIDC_TOKEN_REQUIRED|GENERATION_CHANGED_RETRY|NO_COMPLETED_GENERATION)$/.test(reason)
      ? reason : error instanceof Error && error.name === 'TimeoutError' ? 'SOURCE_TIMEOUT' : 'SOURCE_UNAVAILABLE';
    console.error('Dashboard read failed', code);
    return json({ error: code }, 503);
  }
}
