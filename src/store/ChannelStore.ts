import { makeAutoObservable, runInAction } from 'mobx';

import { loadChannelSnapshot, saveChannelSnapshot } from '@/lib/db';
import type { LightningTransport } from '@/lib/lnc';
import type { Channel } from '@/lib/types';
import { ChannelViewModel } from '@/viewmodels/ChannelViewModel';
import type { SettingsStore } from './SettingsStore';

export type SortKey = 'alias' | 'capacity' | 'local' | 'remote' | 'ratio' | 'uptime';
export type SortDirection = 'asc' | 'desc';

export class ChannelStore {
  channels: Channel[] = [];
  loading = false;
  error: string | null = null;
  /** True when `channels` came from IndexedDB rather than a live fetch. */
  fromCache = false;

  query = '';
  sortKey: SortKey = 'capacity';
  sortDirection: SortDirection = 'desc';
  selectedChannelPoint: string | null = null;

  private inFlight: AbortController | null = null;
  private viewModels = new Map<string, ChannelViewModel>();

  constructor(
    private readonly transport: LightningTransport,
    private readonly settings: SettingsStore,
    initial: Channel[] = [],
  ) {
    this.channels = initial;
    makeAutoObservable<this, 'viewModels' | 'inFlight'>(
      this,
      // Neither is UI state: keeping them unobserved lets `allViewModels` refresh
      // its memo cache without violating MobX's no-writes-in-a-computed rule.
      { viewModels: false, inFlight: false },
      { autoBind: true },
    );
  }

  /**
   * View models are memoised by channel point and rebuilt only when the
   * underlying channel object changes, so identity is stable across renders
   * and a poll that returns unchanged data causes no re-render.
   */
  get allViewModels(): ChannelViewModel[] {
    const next = new Map<string, ChannelViewModel>();
    for (const channel of this.channels) {
      const existing = this.viewModels.get(channel.channelPoint);
      next.set(
        channel.channelPoint,
        existing && existing.channel === channel
          ? existing
          : new ChannelViewModel(channel, this.settings),
      );
    }
    this.viewModels = next;
    return [...next.values()];
  }

  get visibleChannels(): ChannelViewModel[] {
    const filtered = this.allViewModels.filter((vm) => {
      if (this.settings.hideInactive && !vm.channel.active) return false;
      return vm.matches(this.query);
    });

    const direction = this.sortDirection === 'asc' ? 1 : -1;
    return filtered.sort((a, b) => direction * compare(a, b, this.sortKey));
  }

  get selected(): ChannelViewModel | null {
    if (!this.selectedChannelPoint) return null;
    return this.allViewModels.find((vm) => vm.id === this.selectedChannelPoint) ?? null;
  }

  get totals(): { capacitySat: number; localSat: number; remoteSat: number } {
    return this.visibleChannels.reduce(
      (acc, vm) => ({
        capacitySat: acc.capacitySat + vm.channel.capacitySat,
        localSat: acc.localSat + vm.channel.localBalanceSat,
        remoteSat: acc.remoteSat + vm.channel.remoteBalanceSat,
      }),
      { capacitySat: 0, localSat: 0, remoteSat: 0 },
    );
  }

  get inactiveCount(): number {
    return this.channels.filter((c) => !c.active).length;
  }

  setQuery(query: string): void {
    this.query = query;
  }

  /** Clicking the active column flips direction; a new column starts descending. */
  sortBy(key: SortKey): void {
    if (this.sortKey === key) {
      this.sortDirection = this.sortDirection === 'asc' ? 'desc' : 'asc';
    } else {
      this.sortKey = key;
      this.sortDirection = key === 'alias' ? 'asc' : 'desc';
    }
  }

  select(channelPoint: string | null): void {
    this.selectedChannelPoint = channelPoint;
  }

  /** Paints the last known channel list while the live fetch is still open. */
  async hydrateFromCache(): Promise<void> {
    if (this.channels.length > 0) return;
    const snapshot = await loadChannelSnapshot();
    if (snapshot.length === 0) return;
    runInAction(() => {
      if (this.channels.length > 0) return;
      this.fromCache = true;
      this.channels = snapshot.map((s) => ({
        channelPoint: s.channelPoint,
        chanId: '',
        remotePubkey: '',
        remoteAlias: s.remoteAlias,
        capacitySat: s.capacitySat,
        localBalanceSat: s.localBalanceSat,
        remoteBalanceSat: s.remoteBalanceSat,
        localChanReserveSat: Math.floor(s.capacitySat * 0.01),
        active: s.active,
        isPrivate: false,
        uptimeRatio: 0,
        numUpdates: 0,
        totalSatoshisSent: 0,
        totalSatoshisReceived: 0,
        feeRatePpm: 0,
        baseFeeMsat: 0,
      }));
    });
  }

  async refresh(): Promise<void> {
    this.inFlight?.abort();
    const controller = new AbortController();
    this.inFlight = controller;

    runInAction(() => {
      this.loading = true;
      this.error = null;
    });

    try {
      const channels = await this.transport.listChannels(controller.signal);
      runInAction(() => {
        this.channels = channels;
        this.fromCache = false;
        this.loading = false;
      });
      void saveChannelSnapshot(channels);
    } catch (error) {
      if (controller.signal.aborted) return;
      runInAction(() => {
        this.error =
          error instanceof Error ? error.message : 'Failed to list channels';
        this.loading = false;
      });
    } finally {
      if (this.inFlight === controller) this.inFlight = null;
    }
  }

  dispose(): void {
    this.inFlight?.abort();
    this.inFlight = null;
  }
}

function compare(a: ChannelViewModel, b: ChannelViewModel, key: SortKey): number {
  switch (key) {
    case 'alias':
      return a.channel.remoteAlias.localeCompare(b.channel.remoteAlias, 'en');
    case 'capacity':
      return a.channel.capacitySat - b.channel.capacitySat;
    case 'local':
      return a.channel.localBalanceSat - b.channel.localBalanceSat;
    case 'remote':
      return a.channel.remoteBalanceSat - b.channel.remoteBalanceSat;
    case 'ratio':
      return a.localRatio - b.localRatio;
    case 'uptime':
      return a.channel.uptimeRatio - b.channel.uptimeRatio;
  }
}
