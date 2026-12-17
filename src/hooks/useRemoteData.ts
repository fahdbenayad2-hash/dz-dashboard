import { useCallback, useEffect, useRef, useState } from 'react';

export function useRemoteData<T>(
  fetcher: (signal?: AbortSignal) => Promise<T[]>,
  cached?: () => Promise<{ data: T[]; savedAt: Date } | null>,
) {
  const [state, setState] = useState<{ data: T[]; loading: boolean; refreshing: boolean; error: string | null; lastUpdated: Date | null }>({
    data: [], loading: true, refreshing: false, error: null, lastUpdated: null,
  });
  const active = useRef<AbortController | null>(null);
  const refresh = useCallback(async () => {
    if (active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setState(previous => ({ ...previous, refreshing: true }));
    try {
      const data = await fetcher(controller.signal);
      // Unchanged data keeps the same array, so pages skip recomputing.
      if (!controller.signal.aborted) setState(previous => ({ data: previous.data === data ? previous.data : data, loading: false, refreshing: false, error: null, lastUpdated: new Date() }));
    } catch {
      if (!controller.signal.aborted) setState(previous => ({ ...previous, loading: false, refreshing: false, error: 'تعذّر قراءة البيانات من Google Sheets. أعد المحاولة.' }));
    } finally {
      if (active.current === controller) active.current = null;
    }
  }, [fetcher]);

  useEffect(() => {
    let cancelled = false;
    const initial = setTimeout(() => {
      void (async () => {
        // Show the copy saved on this device right away, then refresh from the network.
        const saved = cached ? await cached().catch(() => null) : null;
        if (cancelled) return;
        if (saved) setState(previous => previous.lastUpdated ? previous : { data: saved.data, loading: false, refreshing: true, error: null, lastUpdated: saved.savedAt });
        void refresh();
      })();
    }, 0);
    // No polling while the app is in the background; catch up as soon as it is shown again.
    const interval = setInterval(() => { if (!document.hidden) void refresh(); }, 60_000);
    const onVisible = () => { if (!document.hidden) void refresh(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisible);
      clearTimeout(initial);
      clearInterval(interval);
      active.current?.abort();
      active.current = null;
    };
  }, [refresh, cached]);
  return { ...state, refresh };
}
