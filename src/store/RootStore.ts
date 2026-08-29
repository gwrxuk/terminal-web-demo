import { makeAutoObservable, runInAction } from 'mobx';

import { createLoopApi, type LoopApi } from '@/lib/loop-api';
import { createTransport, type ConnectionStatus, type LightningTransport } from '@/lib/lnc';
import type { Channel, NodeSummary, Swap } from '@/lib/types';
import { ChannelStore } from './ChannelStore';
import { NodeStore } from './NodeStore';
import { SettingsStore } from './SettingsStore';
import { SwapStore } from './SwapStore';

/**
 * State the server rendered with, handed to the client so the first paint and
 * the first client render agree. Anything time-dependent (`now`) is captured
 * once on the server and threaded through rather than read again in the browser.
 */
export interface InitialState {
  nodeSummary: NodeSummary | null;
  channels: Channel[];
  swaps: Swap[];
  now: number;
}

export const EMPTY_INITIAL_STATE: InitialState = {
  nodeSummary: null,
  channels: [],
  swaps: [],
  now: 0,
};

export class RootStore {
  readonly settings: SettingsStore;
  readonly node: NodeStore;
  readonly channels: ChannelStore;
  readonly swaps: SwapStore;

  connectionStatus: ConnectionStatus;
  /** Server render time, used so relative timestamps hydrate identically. */
  readonly renderedAt: number;

  private disposeStatus: (() => void) | null = null;

  constructor(
    initial: InitialState = EMPTY_INITIAL_STATE,
    private readonly transport: LightningTransport = createTransport(),
    loopApi: LoopApi = createLoopApi(),
  ) {
    this.renderedAt = initial.now || Date.now();
    this.settings = new SettingsStore();
    this.node = new NodeStore(transport, initial.nodeSummary, this.renderedAt);
    this.channels = new ChannelStore(transport, this.settings, initial.channels);
    this.swaps = new SwapStore(loopApi, initial.swaps);
    this.connectionStatus = transport.status;

    makeAutoObservable<this, 'disposeStatus' | 'transport'>(
      this,
      {
        settings: false,
        node: false,
        channels: false,
        swaps: false,
        renderedAt: false,
        disposeStatus: false,
        transport: false,
      },
      { autoBind: true },
    );
  }

  get isConnected(): boolean {
    return this.connectionStatus === 'connected';
  }

  /**
   * Client-side startup. Server rendering already supplied the first snapshot,
   * so this only wires up the pieces that need a browser: persisted settings,
   * the IndexedDB channel cache, and the polling loops.
   */
  async start(): Promise<void> {
    this.disposeStatus = this.transport.onStatusChange((status) => {
      runInAction(() => {
        this.connectionStatus = status;
      });
    });

    await this.settings.hydrate();
    await this.channels.hydrateFromCache();

    void this.node.refresh();
    void this.channels.refresh();
    this.node.startPolling();

    if (this.swaps.hasPending) this.swaps.startPolling();
  }

  async connect(): Promise<void> {
    await this.transport.connect({
      pairingPhrase: this.settings.pairingPhrase,
      mailboxHost: this.settings.mailboxHost,
    });
  }

  disconnect(): void {
    this.transport.disconnect();
  }

  dispose(): void {
    this.disposeStatus?.();
    this.disposeStatus = null;
    this.settings.dispose();
    this.node.dispose();
    this.channels.dispose();
    this.swaps.dispose();
  }
}
