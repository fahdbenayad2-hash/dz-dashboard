import { useCallback } from 'react';
import { useSearchParams, type SetURLSearchParams } from 'react-router-dom';

/*
 * React Router applies each setSearchParams call to the URL as it was when the
 * event started, so two changes in the same click (e.g. "from" and "to") would
 * overwrite each other. Changes made in the same tick are collected here and
 * written once.
 */
let pending: URLSearchParams | null = null;

export function updateUrlParams(setParams: SetURLSearchParams, change: (params: URLSearchParams) => void) {
  if (!pending) {
    pending = new URLSearchParams(window.location.search);
    queueMicrotask(() => {
      const next = pending!;
      pending = null;
      setParams(next, { replace: true });
    });
  }
  change(pending);
}

/**
 * A string state kept in the page URL (?key=value), so a filtered view can be
 * shared or reopened. The default value is left out of the URL.
 */
export function useUrlState(key: string, fallback = ''): [string, (value: string) => void] {
  const [params, setParams] = useSearchParams();
  const value = params.get(key) ?? fallback;
  const setValue = useCallback((next: string) => {
    updateUrlParams(setParams, url => {
      if (next === fallback || next === '') url.delete(key); else url.set(key, next);
    });
  }, [key, fallback, setParams]);
  return [value, setValue];
}
