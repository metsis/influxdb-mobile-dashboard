/** Tiny TTL memo: concurrent callers share one in-flight promise, failures aren't cached. */
export function createCache(ttlMs: number) {
  const entries = new Map<string, { expires: number; value: Promise<unknown> }>();

  return function cached<T>(key: string, fn: () => Promise<T>): Promise<T> {
    const now = Date.now();
    const hit = entries.get(key);
    if (hit && hit.expires > now) return hit.value as Promise<T>;

    const value = fn();
    entries.set(key, { expires: now + ttlMs, value });
    value.catch(() => {
      if (entries.get(key)?.value === value) entries.delete(key);
    });
    // Drop expired entries so the map can't grow without bound.
    for (const [k, e] of entries) if (e.expires <= now) entries.delete(k);
    return value;
  };
}
