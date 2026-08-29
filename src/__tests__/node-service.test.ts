import {
  LOOP_TERMS,
  QuoteError,
  __resetSwaps,
  createSwap,
  currentBlockHeight,
  getNodeSummary,
  listChannels,
  listSwaps,
  quoteSwap,
  stateForElapsed,
} from '@/server/node-service';

beforeEach(() => {
  __resetSwaps();
});

describe('mock node', () => {
  it('produces the same channel set on every call', () => {
    // SSR and the client both read this; if it drifts, React reports a
    // hydration mismatch instead of rendering.
    expect(listChannels()).toEqual(listChannels());
    expect(listChannels()).toHaveLength(18);
  });

  it('reports balances that reconcile with the channel list', () => {
    const summary = getNodeSummary();
    const active = listChannels().filter((c) => c.active);

    expect(summary.numActiveChannels).toBe(active.length);
    expect(summary.balances.remoteSat).toBe(
      active.reduce((sum, c) => sum + c.remoteBalanceSat, 0),
    );
  });

  it('excludes the unspendable channel reserve from outbound liquidity', () => {
    const summary = getNodeSummary();
    const active = listChannels().filter((c) => c.active);
    const naive = active.reduce((sum, c) => sum + c.localBalanceSat, 0);

    expect(summary.balances.localSat).toBeLessThan(naive);
  });

  it('advances the block height roughly every ten minutes', () => {
    const t0 = Date.UTC(2025, 0, 1);
    expect(currentBlockHeight(t0 + 600_000) - currentBlockHeight(t0)).toBe(1);
  });
});

describe('quoteSwap', () => {
  it('charges routing fees only for Loop Out', () => {
    expect(quoteSwap('LOOP_OUT', 1_000_000).routingFeeSat).toBeGreaterThan(0);
    expect(quoteSwap('LOOP_IN', 1_000_000).routingFeeSat).toBe(0);
  });

  it('totals its own components', () => {
    const quote = quoteSwap('LOOP_OUT', 2_000_000);
    expect(quote.totalFeeSat).toBe(
      quote.swapFeeSat + quote.routingFeeSat + quote.onchainFeeSat,
    );
  });

  it.each([
    [LOOP_TERMS.minSwapAmountSat - 1],
    [LOOP_TERMS.maxSwapAmountSat + 1],
  ])('rejects %s sats as out of terms', (amount) => {
    expect(() => quoteSwap('LOOP_OUT', amount)).toThrow(QuoteError);
  });

  it('rejects fractional amounts', () => {
    expect(() => quoteSwap('LOOP_OUT', 1_000_000.5)).toThrow(/whole number/);
  });
});

describe('swap lifecycle', () => {
  it.each([
    [0, 'INITIATED'],
    [4_000, 'HTLC_PUBLISHED'],
    [12_000, 'PREIMAGE_REVEALED'],
    [20_000, 'SUCCESS'],
  ])('is %sms in -> %s', (elapsed, expected) => {
    expect(stateForElapsed(elapsed, false)).toBe(expected);
  });

  it('fails after the HTLC stage when the swap is doomed', () => {
    expect(stateForElapsed(4_000, true)).toBe('HTLC_PUBLISHED');
    expect(stateForElapsed(20_000, true)).toBe('FAILED');
  });

  it('returns a new swap in its initial state and lists it first', () => {
    const now = Date.UTC(2025, 5, 1);
    const swap = createSwap('LOOP_OUT', 1_000_000, [], now);

    expect(swap.state).toBe('INITIATED');
    expect(listSwaps(now)[0]?.id).toBe(swap.id);
  });

  it('surfaces a failure reason once a swap has failed', () => {
    const now = Date.UTC(2025, 5, 1);
    // One in five demo swaps fails, so the failure path stays reachable by hand.
    const created = Array.from({ length: 5 }, () =>
      createSwap('LOOP_IN', 1_000_000, [], now),
    );
    const settled = listSwaps(now + 30_000).filter((swap) =>
      created.some((c) => c.id === swap.id),
    );
    const failed = settled.find((swap) => swap.state === 'FAILED');

    expect(failed).toBeDefined();
    expect(failed?.failureReason).toMatch(/timeout/);
    expect(settled.filter((swap) => swap.state === 'SUCCESS')).toHaveLength(4);
  });
});
