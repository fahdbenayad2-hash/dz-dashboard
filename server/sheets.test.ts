import { afterEach, beforeEach, expect, it, vi } from 'vitest';
beforeEach(() => {
  vi.resetModules();
  vi.stubEnv('GOOGLE_SERVICE_ACCOUNT_EMAIL', 'reader@synthetic.iam.gserviceaccount.com');
  vi.stubEnv('GOOGLE_WIF_AUDIENCE', '//iam.googleapis.com/projects/123/locations/global/workloadIdentityPools/vercel/providers/vercel');
  vi.stubEnv('SHEET_ID', 'synthetic-sheet');
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
it('skips unchanged archives and ignores an older recent snapshot', async () => {
  const { fetchPublishedSheets } = await import('./sheets');
  const reads: string[] = [];
  vi.stubGlobal('fetch', async (url: string, options: RequestInit) => {
    const auth = authResponse(url, options);
    if (auth) return auth;
    reads.push(url);
    const recent = url.includes('Recent');
    return Response.json({ values: [[], url.includes('Status')
      ? [recent ? 'fast' : 'full', recent ? '2026-12-13' : '2026-12-14', 'completed']
      : [1, recent ? 'pending' : 'delivered']] });
  });
  expect(await fetchPublishedSheets('synthetic-vercel-token', 'full')).toBeNull();
  expect(reads.every(url => url.includes('Status'))).toBe(true);
  const data = await fetchPublishedSheets('synthetic-vercel-token');
  expect(data?.Tracking[0].c?.[1].v).toBe('delivered');
  expect(data?.generation).toBe('full');
});
function authResponse(url: string, options: RequestInit) {
  if (url.includes('sts.googleapis.com')) {
    const input = JSON.parse(options.body as string);
    expect(input.subjectToken).toBe('synthetic-vercel-token');
    expect(input.subjectTokenType).toBe('urn:ietf:params:oauth:token-type:jwt');
    return Response.json({ access_token: 'synthetic-federated-token' });
  }
  if (url.includes('iamcredentials.googleapis.com')) {
    const input = JSON.parse(options.body as string);
    expect(input.scope).toEqual(['https://www.googleapis.com/auth/spreadsheets.readonly']);
    expect(input.lifetime).toBe('3600s');
    return Response.json({ accessToken: 'synthetic-google-token', expireTime: new Date(Date.now() + 3600000).toISOString() });
  }
}
it('exchanges request identity for read-only credentials and rejects changing generations', async () => {
  const { fetchPublishedSheets } = await import('./sheets');
  let statusReads = 0;
  vi.stubGlobal('fetch', vi.fn(async (url: string, options: RequestInit) => {
    const auth = authResponse(url, options); if (auth) return auth;
    expect(url).toContain('valueRenderOption=UNFORMATTED_VALUE');
    if (url.includes('SyncStatus')) return Response.json({ values: [['Generation', 'CompletedAt', 'Status'], [++statusReads === 1 ? 'old' : 'new', '2026-09-07T10:00:00Z', 'completed']] });
    return Response.json({ values: [['ID'], [1, '2026-09-07', '', '', '', '', '', 4750, 950]] });
  }));
  await expect(fetchPublishedSheets('synthetic-vercel-token')).rejects.toThrow('GENERATION_CHANGED');
});
it('rejects federation failure without leaking upstream response bodies', async () => {
  const { fetchSheet } = await import('./sheets');
  vi.stubGlobal('fetch', vi.fn(async () => new Response('sensitive upstream details', { status: 401 })));
  await expect(fetchSheet('Orders', 'synthetic-vercel-token')).rejects.toThrow('SHEETS_FEDERATION_FAILED');
});
it('requires a completed generation before reading datasets', async () => {
  const { fetchPublishedSheets } = await import('./sheets');
  const fetcher = vi.fn(async (url: string, options: RequestInit) => authResponse(url, options) || Response.json({ values: [['Generation']] }));
  vi.stubGlobal('fetch', fetcher);
  await expect(fetchPublishedSheets('synthetic-vercel-token')).rejects.toThrow('NO_COMPLETED_GENERATION');
  expect(fetcher).toHaveBeenCalledTimes(3);
});
it('rejects arbitrary sheet ranges before making requests', async () => {
  const { fetchSheet } = await import('./sheets');
  const fetcher = vi.fn(); vi.stubGlobal('fetch', fetcher);
  await expect(fetchSheet('Secrets', 'synthetic-vercel-token')).rejects.toThrow('UNKNOWN_SHEET');
  expect(fetcher).not.toHaveBeenCalled();
});
it('does not fall back to a static private key when request identity is missing', async () => {
  const { fetchSheet } = await import('./sheets');
  const fetcher = vi.fn(); vi.stubGlobal('fetch', fetcher);
  vi.stubEnv('GOOGLE_PRIVATE_KEY', 'must-not-be-used');
  await expect(fetchSheet('Orders')).rejects.toThrow('OIDC_TOKEN_REQUIRED');
  expect(fetcher).not.toHaveBeenCalled();
});
it('rejects invalid provider resources before transmitting identity', async () => {
  const { fetchSheet } = await import('./sheets');
  const fetcher = vi.fn(); vi.stubGlobal('fetch', fetcher);
  vi.stubEnv('GOOGLE_WIF_AUDIENCE', 'https://unexpected.example');
  await expect(fetchSheet('Orders', 'synthetic-vercel-token')).rejects.toThrow('SHEETS_NOT_CONFIGURED');
  expect(fetcher).not.toHaveBeenCalled();
});

it('overlays recent rows by order id while preserving historical rows', async () => {
  const { mergeRows } = await import('./sheets');
  const row = (id: number, status: string) => ({ c: [{ v: id }, { v: status }] });
  expect(mergeRows([row(2, 'new')], [row(2, 'old'), row(1, 'history')]))
    .toEqual([row(2, 'new'), row(1, 'history')]);
});
it('sends only recent rows to a client that already holds the full snapshot', async () => {
  const { fetchPublishedSheets } = await import('./sheets');
  const reads: string[] = [];
  vi.stubGlobal('fetch', async (url: string, options: RequestInit) => {
    const auth = authResponse(url, options);
    if (auth) return auth;
    reads.push(decodeURIComponent(url));
    if (url.includes('RecentStatus')) return Response.json({ values: [[], ['fast-2', '2026-12-15T10:00:00Z', 'completed']] });
    if (url.includes('SyncStatus')) return Response.json({ values: [[], ['full', '2026-12-14T10:00:00Z', 'completed']] });
    return Response.json({ values: [[], [7, 'recent']] });
  });
  const data = await fetchPublishedSheets('synthetic-vercel-token', 'full:fast-1', true);
  expect(data).toMatchObject({ delta: true, base: 'full', generation: 'full:fast-2' });
  expect(data?.Orders.map(row => row.c?.[0].v)).toEqual([7]);
  expect(reads.some(url => /values\/(Orders|Tracking)!/.test(url))).toBe(false);
  // Without delta support, or holding an older snapshot, the full data is sent.
  expect(await fetchPublishedSheets('synthetic-vercel-token', 'older:fast-1', true)).not.toHaveProperty('delta');
  expect(await fetchPublishedSheets('synthetic-vercel-token', 'full:fast-1')).not.toHaveProperty('delta');
});

it('slims product items to the fields the dashboard reads', async () => {
  const { slimItems } = await import('./sheets');
  const raw = JSON.stringify([{ id: 9, order_id: 1, options: [], price: '4900', quantity: 2, product_id: 31, product: { id: 31, name: 'حجاب', ref: 'X1', identified: 1, alias_name: null } }]);
  const slim = slimItems(raw) as string;
  expect(slim.length).toBeLessThan(raw.length / 2);
  expect(JSON.parse(slim)).toEqual([{ product_id: 31, product: { name: 'حجاب' }, quantity: 2, price: '4900' }]);
  expect(slimItems('not json')).toBe('not json');
  expect(slimItems(42)).toBe(42);
});
