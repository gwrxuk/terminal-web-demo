import { SwapStore } from '@/store/SwapStore';
import { FakeLoopApi } from '@/test-utils';
import type { Swap } from '@/lib/types';

function setup(swaps: Swap[] = []) {
  const api = new FakeLoopApi(swaps);
  return { store: new SwapStore(api, swaps), api };
}

describe('amount validation', () => {
  it.each([
    ['', 'Enter an amount'],
    ['abc', 'Amount must be a whole number of sats'],
    ['1000', 'Minimum swap is 250,000 sats'],
    ['9000000', 'Maximum swap is 5,000,000 sats'],
  ])('rejects %s', (input, message) => {
    const { store } = setup();
    store.setAmountInput(input);
    expect(store.amountError).toBe(message);
    expect(store.canQuote).toBe(false);
  });

  it('accepts a grouped amount inside the terms', () => {
    const { store } = setup();
    store.setAmountInput('1,000,000');
    expect(store.amountError).toBeNull();
    expect(store.amountSat).toBe(1_000_000);
  });
});

describe('quoting', () => {
  it('advances to review with the quote attached', async () => {
    const { store, api } = setup();
    await store.requestQuote();

    expect(api.quoteCalls).toEqual([{ kind: 'LOOP_OUT', amountSat: 1_000_000 }]);
    expect(store.step).toBe('review');
    expect(store.quote?.totalFeeSat).toBe(7_700);
  });

  it('reports the fee as a share of the amount', async () => {
    const { store } = setup();
    await store.requestQuote();
    expect(store.feePercent).toBeCloseTo(7_700 / 1_000_000);
  });

  it('does not call the service for an invalid amount', async () => {
    const { store, api } = setup();
    store.setAmountInput('10');
    await store.requestQuote();
    expect(api.quoteCalls).toHaveLength(0);
  });

  it('surfaces a service failure and stays on the configure step', async () => {
    const { store, api } = setup();
    api.failQuoteWith = new Error('Loop server unavailable');

    await store.requestQuote();

    expect(store.quoteError).toBe('Loop server unavailable');
    expect(store.step).toBe('configure');
    expect(store.quoting).toBe(false);
  });
});

describe('quote invalidation', () => {
  it.each([
    ['amount', (s: SwapStore) => s.setAmountInput('2000000')],
    ['direction', (s: SwapStore) => s.setKind('LOOP_IN')],
    ['channel scope', (s: SwapStore) => s.toggleChannel('a:0')],
  ])('drops the quote when the %s changes', async (_label, mutate) => {
    const { store } = setup();
    await store.requestQuote();
    expect(store.step).toBe('review');

    mutate(store);

    // A stale quote on the review screen would show fees for a swap the user
    // is no longer about to make.
    expect(store.quote).toBeNull();
    expect(store.step).toBe('configure');
  });

  it('ignores a no-op direction change', async () => {
    const { store } = setup();
    await store.requestQuote();
    store.setKind('LOOP_OUT');
    expect(store.step).toBe('review');
  });
});

describe('submitting', () => {
  it('prepends the new swap and lands on the done step', async () => {
    const { store } = setup();
    await store.requestQuote();
    await store.submit();

    expect(store.step).toBe('done');
    expect(store.swaps[0]?.state).toBe('INITIATED');
    expect(store.lastSubmitted?.amountSat).toBe(1_000_000);
    store.dispose();
  });

  it('passes the scoped channels through to the service', async () => {
    const { store, api } = setup();
    store.toggleChannel('a:0');
    store.toggleChannel('b:0');
    await store.requestQuote();
    await store.submit();

    expect(api.createdSwaps[0]?.channelPoints).toEqual(['a:0', 'b:0']);
    store.dispose();
  });

  it('returns to review with an error when the swap cannot be started', async () => {
    const { store, api } = setup();
    api.failCreateWith = new Error('insufficient outbound liquidity');
    await store.requestQuote();

    await store.submit();

    expect(store.step).toBe('review');
    expect(store.submitError).toBe('insufficient outbound liquidity');
    expect(store.swaps).toHaveLength(0);
  });

  it('refuses to submit without a quote', async () => {
    const { store, api } = setup();
    await store.submit();
    expect(api.createdSwaps).toHaveLength(0);
  });

  it('toggling a channel off removes it', () => {
    const { store } = setup();
    store.toggleChannel('a:0');
    store.toggleChannel('a:0');
    expect(store.selectedChannelPoints).toEqual([]);
  });
});

describe('pending swaps', () => {
  const pending: Swap = {
    id: 's1',
    kind: 'LOOP_OUT',
    amountSat: 1_000_000,
    totalFeeSat: 7_700,
    state: 'HTLC_PUBLISHED',
    channelPoints: [],
    createdAt: new Date(0).toISOString(),
    updatedAt: new Date(0).toISOString(),
  };

  it('counts only in-flight states', () => {
    const { store } = setup([pending, { ...pending, id: 's2', state: 'SUCCESS' }]);
    expect(store.pendingSwaps.map((s) => s.id)).toEqual(['s1']);
    expect(store.hasPending).toBe(true);
  });

  it('stops polling once everything has settled', async () => {
    jest.useFakeTimers();
    const { store, api } = setup([pending]);
    const listSwaps = jest.spyOn(api, 'listSwaps');
    store.startPolling(1_000);

    api.setSwaps([{ ...pending, state: 'SUCCESS' }]);
    await store.refreshSwaps();
    expect(store.hasPending).toBe(false);

    // Polling a settled swap forever is needless load on the Loop service.
    const callsWhenSettled = listSwaps.mock.calls.length;
    jest.advanceTimersByTime(10_000);
    expect(listSwaps).toHaveBeenCalledTimes(callsWhenSettled);

    store.dispose();
    jest.useRealTimers();
  });

  it('swallows a failed poll rather than blanking the table', async () => {
    const { store, api } = setup([pending]);
    jest.spyOn(api, 'listSwaps').mockRejectedValueOnce(new Error('network'));

    await store.refreshSwaps();

    expect(store.swaps).toHaveLength(1);
  });
});
