'use client';

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

import { RootStore, type InitialState } from './RootStore';

/** Exported so tests can mount components against a hand-built store. */
export const StoreContext = createContext<RootStore | null>(null);

/**
 * One store instance per browser tab, created lazily inside `useState` so it is
 * never constructed during the server render — a module-level singleton would
 * be shared between concurrent SSR requests and leak one user's node state into
 * another's response.
 */
export function StoreProvider({
  initialState,
  children,
}: {
  initialState: InitialState;
  children: ReactNode;
}) {
  const [store] = useState(() => new RootStore(initialState));

  useEffect(() => {
    void store.start();
    return () => store.dispose();
  }, [store]);

  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>;
}

export function useStore(): RootStore {
  const store = useContext(StoreContext);
  if (!store) throw new Error('useStore must be used inside <StoreProvider>');
  return store;
}
