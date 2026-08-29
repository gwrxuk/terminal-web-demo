import { ThemeProvider } from '@emotion/react';
import { render, type RenderResult } from '@testing-library/react';
import type { ReactElement } from 'react';

import type { LoopApi } from '@/lib/loop-api';
import type {
  ConnectionStatus,
  LightningTransport,
  LncCredentials,
} from '@/lib/lnc';
import { theme } from '@/lib/theme';
import type { Channel, NodeSummary, Swap, SwapKind } from '@/lib/types';
import { RootStore, type InitialState } from '@/store/RootStore';
import { StoreContext } from '@/store/StoreProvider';

/**
 * An in-memory transport with per-call control.
 *
 * Stores are constructed with a transport rather than reaching for `fetch`
 * themselves, which is what makes this possible: no network stubbing, no
 * timers, and failures are triggered by setting a field.
 */
export class FakeTransport implements LightningTransport {
  status: ConnectionStatus = 'idle';
  lastError: Error | null = null;

  getInfoCalls = 0;
  listChannelsCalls = 0;
  failWith: Error | null = null;

  /** Holds responses open so overlapping requests can be tested. */
  private gate: Promise<void> | null = null;
  private releaseGate: (() => void) | null = null;

  constructor(
    private summary: NodeSummary,
    private channels: Channel[],
  ) {}

  onStatusChange(listener: (status: ConnectionStatus) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private listeners = new Set<(status: ConnectionStatus) => void>();

  setStatus(status: ConnectionStatus): void {
    this.status = status;
    for (const listener of this.listeners) listener(status);
  }

  async connect(credentials: LncCredentials): Promise<void> {
    if (credentials.pairingPhrase.trim() === '') throw new Error('missing phrase');
    this.setStatus('connected');
  }

  disconnect(): void {
    this.setStatus('idle');
  }

  block(): void {
    this.gate = new Promise<void>((resolve) => {
      this.releaseGate = resolve;
    });
  }

  release(): void {
    this.releaseGate?.();
    this.gate = null;
    this.releaseGate = null;
  }

  async getInfo(): Promise<NodeSummary> {
    this.getInfoCalls += 1;
    if (this.gate) await this.gate;
    if (this.failWith) throw this.failWith;
    return this.summary;
  }

  async listChannels(): Promise<Channel[]> {
    this.listChannelsCalls += 1;
    if (this.gate) await this.gate;
    if (this.failWith) throw this.failWith;
    return this.channels;
  }

  setChannels(channels: Channel[]): void {
    this.channels = channels;
  }
}

export class FakeLoopApi implements LoopApi {
  quoteCalls: Array<{ kind: SwapKind; amountSat: number }> = [];
  createdSwaps: Swap[] = [];
  failQuoteWith: Error | null = null;
  failCreateWith: Error | null = null;

  constructor(private swaps: Swap[] = []) {}

  async quote(kind: SwapKind, amountSat: number) {
    this.quoteCalls.push({ kind, amountSat });
    if (this.failQuoteWith) throw this.failQuoteWith;
    return {
      kind,
      amountSat,
      swapFeeSat: 500,
      routingFeeSat: kind === 'LOOP_OUT' ? 400 : 0,
      onchainFeeSat: 6_800,
      totalFeeSat: kind === 'LOOP_OUT' ? 7_700 : 7_300,
      expiresInSec: 60,
      minAmountSat: 250_000,
      maxAmountSat: 5_000_000,
    };
  }

  async listSwaps() {
    return this.swaps;
  }

  setSwaps(swaps: Swap[]): void {
    this.swaps = swaps;
  }

  async createSwap(kind: SwapKind, amountSat: number, channelPoints: string[]) {
    if (this.failCreateWith) throw this.failCreateWith;
    const swap: Swap = {
      id: `swap-${this.createdSwaps.length + 1}`,
      kind,
      amountSat,
      totalFeeSat: 7_700,
      state: 'INITIATED',
      channelPoints,
      createdAt: new Date(0).toISOString(),
      updatedAt: new Date(0).toISOString(),
    };
    this.createdSwaps.push(swap);
    this.swaps = [swap, ...this.swaps];
    return swap;
  }
}

export function makeChannel(overrides: Partial<Channel> = {}): Channel {
  const capacitySat = overrides.capacitySat ?? 1_000_000;
  return {
    channelPoint: 'aa'.repeat(32) + ':0',
    chanId: '800000000000000000',
    remotePubkey: '02' + 'bb'.repeat(32),
    remoteAlias: 'peer',
    capacitySat,
    localBalanceSat: Math.floor(capacitySat / 2),
    remoteBalanceSat: Math.floor(capacitySat / 2),
    localChanReserveSat: Math.floor(capacitySat * 0.01),
    active: true,
    isPrivate: false,
    uptimeRatio: 0.99,
    numUpdates: 100,
    totalSatoshisSent: 0,
    totalSatoshisReceived: 0,
    feeRatePpm: 100,
    baseFeeMsat: 1_000,
    ...overrides,
  };
}

export function makeSummary(overrides: Partial<NodeSummary> = {}): NodeSummary {
  return {
    alias: 'test-node',
    pubkey: '03' + 'cc'.repeat(32),
    version: '0.18.5-beta',
    network: 'mainnet',
    blockHeight: 880_000,
    syncedToChain: true,
    numPeers: 3,
    numActiveChannels: 3,
    numInactiveChannels: 0,
    numPendingChannels: 0,
    balances: {
      onchainConfirmedSat: 1_000_000,
      onchainUnconfirmedSat: 0,
      localSat: 2_000_000,
      remoteSat: 3_000_000,
      pendingOpenLocalSat: 0,
    },
    updatedAt: new Date(0).toISOString(),
    ...overrides,
  };
}

export function makeStore(
  options: {
    channels?: Channel[];
    summary?: NodeSummary;
    swaps?: Swap[];
    transport?: LightningTransport;
    loopApi?: LoopApi;
  } = {},
): { store: RootStore; transport: FakeTransport; loopApi: FakeLoopApi } {
  const summary = options.summary ?? makeSummary();
  const channels = options.channels ?? [makeChannel()];
  const transport = (options.transport as FakeTransport) ?? new FakeTransport(summary, channels);
  const loopApi = (options.loopApi as FakeLoopApi) ?? new FakeLoopApi(options.swaps ?? []);

  const initial: InitialState = {
    nodeSummary: summary,
    channels,
    swaps: options.swaps ?? [],
    now: Date.UTC(2025, 5, 1),
  };

  return { store: new RootStore(initial, transport, loopApi), transport, loopApi };
}

export function renderWithStore(ui: ReactElement, store: RootStore): RenderResult {
  return render(
    <ThemeProvider theme={theme}>
      <StoreContext.Provider value={store}>{ui}</StoreContext.Provider>
    </ThemeProvider>,
  );
}
