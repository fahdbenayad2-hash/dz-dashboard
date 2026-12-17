type Cell = { v: unknown; f?: string };
export type SheetRow = { c: Cell[] | null };
let cached: { key: string; token: string; expires: number } | undefined;
// Tokens are issued for each deployment request by Vercel and validated by Google STS.
// GOOGLE_WIF_AUDIENCE is a fixed provider resource name, never caller supplied.
async function accessToken(oidcToken?: string) {
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  const audience = process.env.GOOGLE_WIF_AUDIENCE;
  if (!email || !/^[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+\.iam\.gserviceaccount\.com$/.test(email) || !audience || !/^\/\/iam\.googleapis\.com\/projects\/\d+\/locations\/global\/workloadIdentityPools\/[\w-]+\/providers\/[\w-]+$/.test(audience)) throw new Error('SHEETS_NOT_CONFIGURED');
  if (!oidcToken || oidcToken.length > 16384) throw new Error('OIDC_TOKEN_REQUIRED');
  // The read-only Google token is reused for its lifetime instead of two extra
  // Google round trips on every request; each request still needs a Vercel identity token.
  const cacheKey = email + audience;
  if (cached?.key === cacheKey && cached.expires > Date.now() + 60000) return cached.token;
  const exchange = await fetch('https://sts.googleapis.com/v1/token', {
    method: 'POST', signal: AbortSignal.timeout(15000),
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ audience, grantType: 'urn:ietf:params:oauth:grant-type:token-exchange', requestedTokenType: 'urn:ietf:params:oauth:token-type:access_token', scope: 'https://www.googleapis.com/auth/cloud-platform', subjectTokenType: 'urn:ietf:params:oauth:token-type:jwt', subjectToken: oidcToken }),
  });
  if (!exchange.ok) throw new Error('SHEETS_FEDERATION_FAILED');
  const federated = await exchange.json() as { access_token?: string };
  if (typeof federated.access_token !== 'string' || !federated.access_token) throw new Error('SHEETS_AUTH_INVALID');
  const response = await fetch(`https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/${encodeURIComponent(email)}:generateAccessToken`, {
    method: 'POST', signal: AbortSignal.timeout(15000),
    headers: { Authorization: 'Bearer ' + federated.access_token, 'Content-Type': 'application/json' },
    body: JSON.stringify({ scope: ['https://www.googleapis.com/auth/spreadsheets.readonly'], lifetime: '3600s' }),
  });
  if (!response.ok) throw new Error('SHEETS_IMPERSONATION_FAILED');
  const result = await response.json() as { accessToken?: string; expireTime?: string };
  const expires = Date.parse(result.expireTime || '');
  if (typeof result.accessToken !== 'string' || !result.accessToken || !Number.isFinite(expires) || expires <= Date.now()) throw new Error('SHEETS_AUTH_INVALID');
  cached = { key: cacheKey, token: result.accessToken, expires };
  return cached.token;
}

export async function fetchSheet(sheet: string, oidcToken?: string): Promise<SheetRow[]> {
  if (!['Orders', 'Tracking', 'SyncStatus', 'RecentOrders', 'RecentTracking', 'RecentStatus'].includes(sheet)) throw new Error('UNKNOWN_SHEET');
  const id = process.env.SHEET_ID;
  if (!id || !/^[\w-]+$/.test(id)) throw new Error('SHEETS_NOT_CONFIGURED');
  const range = sheet.endsWith('Status') ? '!A:C' : '!A:K';
  const response = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${id}/values/${encodeURIComponent(sheet + range)}?valueRenderOption=UNFORMATTED_VALUE&dateTimeRenderOption=FORMATTED_STRING`, {
    headers: { Authorization: 'Bearer ' + await accessToken(oidcToken) }, cache: 'no-store', signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) throw new Error('SHEETS_READ_FAILED');
  const result = await response.json() as { values?: unknown[][] };
  if (result.values !== undefined && !Array.isArray(result.values)) throw new Error('SHEETS_INVALID_RESPONSE');
  return (result.values || []).slice(1).map((row: unknown[]) => ({ c: row.map(v => ({ v })) }));
}

/**
 * knownVersion is what the caller already holds. With allowDelta, a caller that holds the
 * current full snapshot gets only the recent rows (`delta: true`) to merge into its copy.
 */
export async function fetchPublishedSheets(oidcToken?: string, knownVersion?: string, allowDelta = false) {
  const before = await fetchSheet('SyncStatus', oidcToken);
  const generation = before[0]?.c?.[0]?.v;
  const completedAt = before[0]?.c?.[1]?.v;
  if (typeof generation !== 'string' || !generation || before[0]?.c?.[2]?.v !== 'completed') throw new Error('NO_COMPLETED_GENERATION');
  if (!Number.isFinite(Date.parse(String(completedAt)))) throw new Error('NO_COMPLETED_GENERATION');
  const recent = await fetchSheet('RecentStatus', oidcToken).catch(() => []);
  const stamp = recent[0]?.c;
  const fresh = stamp?.[2]?.v === 'completed' && stamp[0]?.v &&
    Date.parse(String(stamp[1]?.v)) > Date.parse(String(completedAt));
  const version = fresh ? generation + ':' + stamp[0].v : generation;
  if (version === knownVersion) return null;

  if (allowDelta && fresh && knownVersion?.split(':')[0] === generation) {
    const delta = await fetchRecentOnly(oidcToken, generation, stamp?.[0]?.v).catch(() => null);
    if (delta) return { ...delta, generation: version, completedAt: String(stamp?.[1]?.v), delta: true as const, base: generation };
  }

  const [orders, tracking, overlay] = await Promise.all([
    fetchSheet('Orders', oidcToken), fetchSheet('Tracking', oidcToken),
    fresh ? Promise.all([fetchSheet('RecentOrders', oidcToken), fetchSheet('RecentTracking', oidcToken)])
      .catch(() => null) : null,
  ]);
  const [after, recentAfter] = await Promise.all([
    fetchSheet('SyncStatus', oidcToken),
    overlay ? fetchSheet('RecentStatus', oidcToken).catch(() => []) : [],
  ]);
  if (after[0]?.c?.[0]?.v !== generation || after[0]?.c?.[2]?.v !== 'completed') throw new Error('GENERATION_CHANGED_RETRY');
  const stable = overlay && recentAfter[0]?.c?.[0]?.v === stamp?.[0]?.v && recentAfter[0]?.c?.[2]?.v === 'completed';
  return {
    Orders: mergeRows(stable ? overlay[0] : [], orders),
    Tracking: mergeRows(stable ? overlay[1] : [], tracking),
    generation: stable ? version : generation,
    completedAt: stable ? String(stamp?.[1]?.v) : String(completedAt),
  };
}
/** Recent rows only, if the full snapshot and the recent stamp did not change while reading. */
async function fetchRecentOnly(oidcToken: string | undefined, generation: string, stampId: unknown) {
  const [orders, tracking] = await Promise.all([fetchSheet('RecentOrders', oidcToken), fetchSheet('RecentTracking', oidcToken)]);
  const [after, recentAfter] = await Promise.all([fetchSheet('SyncStatus', oidcToken), fetchSheet('RecentStatus', oidcToken)]);
  if (after[0]?.c?.[0]?.v !== generation || after[0]?.c?.[2]?.v !== 'completed') return null;
  if (recentAfter[0]?.c?.[0]?.v !== stampId || recentAfter[0]?.c?.[2]?.v !== 'completed') return null;
  return { Orders: mergeRows(orders, []), Tracking: mergeRows(tracking, []) };
}

export async function fetchPublishedSheet(sheet: string, oidcToken?: string) {
  const data = await fetchPublishedSheets(oidcToken);
  if (!data) throw new Error('NO_COMPLETED_GENERATION');
  if (sheet === 'Orders' || sheet === 'Tracking') return data[sheet];
  throw new Error('UNKNOWN_SHEET');
}

export function mergeRows(recent: SheetRow[], archive: SheetRow[]) {
  const seen = new Set<string>();
  return recent.concat(archive).filter(row => {
    const id = String(row.c?.[0]?.v || '');
    if (!id || seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}

/**
 * The items column holds the provider's full product JSON (~360 chars per order), about
 * three quarters of the payload. The dashboard reads only name, id, quantity and price.
 * Keeps the same shape so older parsers still work; anything unexpected is passed through.
 */
export function slimItems(raw: unknown): unknown {
  if (typeof raw !== 'string' || !raw.startsWith('[')) return raw;
  try {
    const rows: unknown = JSON.parse(raw);
    if (!Array.isArray(rows)) return raw;
    return JSON.stringify(rows.map(row => {
      const r = (row ?? {}) as { product_id?: unknown; quantity?: unknown; price?: unknown; product?: { id?: unknown; name?: unknown } };
      return { product_id: r.product_id ?? r.product?.id ?? null, product: { name: r.product?.name ?? null }, quantity: r.quantity ?? null, price: r.price ?? null };
    }));
  } catch { return raw; }
}
