import { useEffect, useState, useSyncExternalStore } from 'react';

/** Current time, ticking every `everyMs` so "x min ago" labels stay fresh. */
export function useNow(everyMs = 30_000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), everyMs);
    return () => clearInterval(id);
  }, [everyMs]);
  return now;
}

const darkQuery = typeof window !== 'undefined' ? window.matchMedia('(prefers-color-scheme: dark)') : null;

/** 'light' | 'dark', following the OS setting live. Charts read colors from CSS and need to redraw on change. */
export function useColorScheme(): 'light' | 'dark' {
  return useSyncExternalStore(
    (cb) => {
      darkQuery?.addEventListener('change', cb);
      return () => darkQuery?.removeEventListener('change', cb);
    },
    () => (darkQuery?.matches ? 'dark' : 'light'),
  );
}

/** useState persisted to localStorage; storage failures (private mode etc.) fall back to memory. */
export function useStoredState<T extends string>(key: string, initial: T, valid: (v: string) => v is T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const v = localStorage.getItem(key);
      if (v !== null && valid(v)) return v;
    } catch {
      /* ignore */
    }
    return initial;
  });
  const set = (v: T) => {
    setValue(v);
    try {
      localStorage.setItem(key, v);
    } catch {
      /* ignore */
    }
  };
  return [value, set] as const;
}

/** Minimal hash router: returns the path part after '#'. */
export function useHashPath(): string {
  return useSyncExternalStore(
    (cb) => {
      window.addEventListener('hashchange', cb);
      return () => window.removeEventListener('hashchange', cb);
    },
    () => window.location.hash.replace(/^#/, '') || '/',
  );
}
