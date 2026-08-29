import { NodeStore } from '@/store/NodeStore';
import { FakeTransport, makeChannel, makeSummary } from '@/test-utils';

function setup() {
  const summary = makeSummary();
  const transport = new FakeTransport(summary, [makeChannel()]);
  return { store: new NodeStore(transport, summary, Date.UTC(2025, 5, 1)), transport };
}

describe('derived balances', () => {
  it('adds on-chain and outbound channel funds', () => {
    const { store } = setup();
    expect(store.totalBalanceSat).toBe(3_000_000);
  });

  it('reports the outbound share of channel liquidity', () => {
    const { store } = setup();
    expect(store.outboundRatio).toBeCloseTo(0.4);
  });

  it('reports zero rather than NaN with no channels open', () => {
    const summary = makeSummary({
      balances: {
        onchainConfirmedSat: 0,
        onchainUnconfirmedSat: 0,
        localSat: 0,
        remoteSat: 0,
        pendingOpenLocalSat: 0,
      },
    });
    const store = new NodeStore(new FakeTransport(summary, []), summary, 0);
    expect(store.outboundRatio).toBe(0);
  });

  it('treats a store with no snapshot as empty', () => {
    const store = new NodeStore(new FakeTransport(makeSummary(), []), null, 0);
    expect(store.totalBalanceSat).toBe(0);
    expect(store.outboundRatio).toBe(0);
  });
});

describe('refresh', () => {
  it('clears a previous error once the node answers again', async () => {
    const { store, transport } = setup();
    transport.failWith = new Error('unreachable');
    await store.refresh();
    expect(store.error).toBe('unreachable');

    transport.failWith = null;
    await store.refresh();

    expect(store.error).toBeNull();
    expect(store.loading).toBe(false);
  });

  it('keeps the last good snapshot when a refresh fails', async () => {
    const { store, transport } = setup();
    transport.failWith = new Error('unreachable');

    await store.refresh();

    expect(store.summary?.alias).toBe('test-node');
  });
});

describe('polling', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('refreshes on the interval and stops when disposed', () => {
    const { store, transport } = setup();
    store.startPolling(1_000);

    jest.advanceTimersByTime(3_000);
    expect(transport.getInfoCalls).toBe(3);

    store.dispose();
    jest.advanceTimersByTime(5_000);
    expect(transport.getInfoCalls).toBe(3);
  });

  it('replaces the old interval instead of stacking a second one', () => {
    const { store, transport } = setup();
    store.startPolling(1_000);
    store.startPolling(1_000);

    jest.advanceTimersByTime(1_000);
    expect(transport.getInfoCalls).toBe(1);
    store.dispose();
  });
});
