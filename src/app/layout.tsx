import type { Metadata } from 'next';

import { getNodeSummary, listChannels, listSwaps } from '@/server/node-service';
import type { InitialState } from '@/store/RootStore';
import { Providers } from './providers';

export const metadata: Metadata = {
  title: 'Terminal Web Demo — Lightning node operations',
  description:
    'A demo Lightning node operations console: channels, liquidity, and Loop swaps.',
};

// The shell renders live node state, so every request is rendered fresh.
export const dynamic = 'force-dynamic';

/**
 * Server-side data fetch for the whole app.
 *
 * The shell always shows node identity, block height and balances, so that
 * snapshot is fetched once here and handed to the MobX root store as its
 * initial state. The first paint is real data rather than a spinner, and the
 * client's first render produces identical markup because it starts from the
 * same snapshot — including `now`, so relative timestamps match.
 */
export default function RootLayout({ children }: { children: React.ReactNode }) {
  const now = Date.now();
  const initialState: InitialState = {
    nodeSummary: getNodeSummary(now),
    channels: listChannels(),
    swaps: listSwaps(now),
    now,
  };

  return (
    <html lang="en">
      <body>
        <Providers initialState={initialState}>{children}</Providers>
      </body>
    </html>
  );
}
