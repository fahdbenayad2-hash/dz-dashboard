/**
 * Keeps the last published sheet data in IndexedDB so the dashboard can
 * open instantly and refresh in the background. Cleared on logout.
 * Every call fails soft: without IndexedDB the app just loads from the network.
 */
const DB = 'dz-dashboard';
const STORE = 'published';
const KEY = 'latest';

function open(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise(resolve => {
    const request = indexedDB.open(DB, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => resolve(null);
    request.onblocked = () => resolve(null);
  });
}

async function run<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T | null> {
  const db = await open();
  if (!db) return null;
  return new Promise(resolve => {
    try {
      const tx = db.transaction(STORE, mode);
      const request = action(tx.objectStore(STORE));
      tx.oncomplete = () => { db.close(); resolve(request.result ?? null); };
      tx.onerror = tx.onabort = () => { db.close(); resolve(null); };
    } catch {
      db.close();
      resolve(null);
    }
  });
}

export interface CachedEntry<T> { data: T; savedAt: number }

export const readCache = <T>() => run<CachedEntry<T>>('readonly', store => store.get(KEY));
export const writeCache = <T>(data: T) => run('readwrite', store => store.put({ data, savedAt: Date.now() } satisfies CachedEntry<T>, KEY));
export const clearCache = () => run('readwrite', store => store.delete(KEY));
