'use client';

import { useEffect, useState } from 'react';

import { useStore } from '@/store/StoreProvider';

/**
 * A clock that is safe to render on the server.
 *
 * The first value is the timestamp the server rendered with, so the server HTML
 * and the first client render produce the same "3m ago" string. Only after
 * mount does it switch to the real clock and start ticking.
 */
export function useNow(intervalMs = 30_000): number {
  const store = useStore();
  const [now, setNow] = useState(store.renderedAt);

  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);

  return now;
}
