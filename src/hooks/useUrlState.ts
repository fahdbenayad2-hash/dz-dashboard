import { useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';

/**
 * A string state kept in the page URL (?key=value), so a filtered view can be
 * shared or reopened. The default value is left out of the URL.
 */
export function useUrlState(key: string, fallback = ''): [string, (value: string) => void] {
  const [params, setParams] = useSearchParams();
  const value = params.get(key) ?? fallback;
  const setValue = useCallback((next: string) => {
    setParams(previous => {
      const updated = new URLSearchParams(previous);
      if (next === fallback || next === '') updated.delete(key); else updated.set(key, next);
      return updated;
    }, { replace: true });
  }, [key, fallback, setParams]);
  return [value, setValue];
}
