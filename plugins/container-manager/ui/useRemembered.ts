import { useCallback, useState } from 'react';

const kept = new Map<string, unknown>();

/**
 * `useState` that outlives the component, until the app closes. A list is
 * unmounted while one of its items is open; without this, coming back means
 * typing the search again.
 */
export function useRemembered<T>(key: string, initial: T): [T, (value: T) => void] {
  const [, setVersion] = useState(0);
  const set = useCallback((value: T) => {
    kept.set(key, value);
    setVersion((v) => v + 1);
  }, [key]);
  return [kept.has(key) ? (kept.get(key) as T) : initial, set];
}
