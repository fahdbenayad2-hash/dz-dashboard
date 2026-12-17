import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const store = new Map<string, string>();
beforeEach(() => {
  vi.resetModules();
  store.clear();
  vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) });
  vi.doMock('../sheetsApi', () => ({ resetDataCache: vi.fn() }));
});
afterEach(() => { vi.unstubAllGlobals(); vi.doUnmock('../sheetsApi'); });

describe('session', () => {
  it('opens optimistically only on a device that was signed in', async () => {
    const auth = await import('../auth');
    expect(auth.optimisticSession()).toBe(false);
    vi.stubGlobal('fetch', async () => Response.json({ authenticated: true }));
    expect(await auth.checkSessionState()).toBe('valid');
    expect(auth.optimisticSession()).toBe(true);
  });

  it('signs out and wipes saved data when the server says the session ended', async () => {
    store.set('dz-session-hint', '1');
    const auth = await import('../auth');
    const { resetDataCache } = await import('../sheetsApi');
    vi.stubGlobal('fetch', async () => Response.json({ authenticated: false }));
    expect(await auth.checkSessionState()).toBe('invalid');
    expect(auth.isAuthenticated()).toBe(false);
    expect(store.has('dz-session-hint')).toBe(false);
    expect(resetDataCache).toHaveBeenCalled();
  });

  it('keeps the session when only the network failed', async () => {
    store.set('dz-session-hint', '1');
    const auth = await import('../auth');
    auth.optimisticSession();
    vi.stubGlobal('fetch', async () => { throw new TypeError('offline'); });
    expect(await auth.checkSessionState()).toBe('unreachable');
    expect(auth.isAuthenticated()).toBe(true);
    expect(store.get('dz-session-hint')).toBe('1');
  });
});
