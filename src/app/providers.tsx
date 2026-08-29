'use client';

import type { ReactNode } from 'react';

import { AppShell } from '@/components/AppShell';
import { GlobalStyles } from '@/components/ui/GlobalStyles';
import { StoreProvider } from '@/store/StoreProvider';
import type { InitialState } from '@/store/RootStore';
import { EmotionRegistry } from './emotion-registry';

export function Providers({
  initialState,
  children,
}: {
  initialState: InitialState;
  children: ReactNode;
}) {
  return (
    <EmotionRegistry>
      <GlobalStyles />
      <StoreProvider initialState={initialState}>
        <AppShell>{children}</AppShell>
      </StoreProvider>
    </EmotionRegistry>
  );
}
