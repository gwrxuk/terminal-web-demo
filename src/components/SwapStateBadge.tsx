'use client';

import type { SwapState } from '@/lib/types';
import { Badge, type BadgeTone } from './ui/primitives';

const COPY: Record<SwapState, { label: string; tone: BadgeTone }> = {
  INITIATED: { label: 'Initiated', tone: 'warning' },
  HTLC_PUBLISHED: { label: 'HTLC published', tone: 'warning' },
  PREIMAGE_REVEALED: { label: 'Preimage revealed', tone: 'accent' },
  SUCCESS: { label: 'Success', tone: 'success' },
  FAILED: { label: 'Failed', tone: 'danger' },
};

export function SwapStateBadge({ state }: { state: SwapState }) {
  const { label, tone } = COPY[state];
  return (
    <Badge tone={tone} data-testid={`swap-state-${state}`}>
      {label}
    </Badge>
  );
}
