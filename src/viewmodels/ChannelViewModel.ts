import { computed, makeObservable } from 'mobx';

import { formatAmount, formatCompact, formatPercent, truncateHex } from '@/lib/format';
import type { Channel } from '@/lib/types';
import type { SettingsStore } from '@/store/SettingsStore';

export type LiquidityHealth = 'depleted' | 'local-heavy' | 'balanced' | 'remote-heavy';

/**
 * Presentation logic for one channel.
 *
 * Kept out of the store so components stay dumb and out of the domain type so
 * `Channel` remains a plain transport shape. Everything here is a MobX computed:
 * re-sorting or re-filtering the table does not recompute strings for rows that
 * did not change.
 */
export class ChannelViewModel {
  constructor(
    readonly channel: Channel,
    private readonly settings: SettingsStore,
  ) {
    makeObservable(this, {
      localRatio: computed,
      sendableSat: computed,
      health: computed,
      healthLabel: computed,
      formattedLocal: computed,
      formattedRemote: computed,
      formattedCapacity: computed,
      compactCapacity: computed,
      ratioLabel: computed,
      shortPeer: computed,
      shortChannelPoint: computed,
      canLoopOut: computed,
      canLoopIn: computed,
    });
  }

  get id(): string {
    return this.channel.channelPoint;
  }

  get localRatio(): number {
    const { localBalanceSat, remoteBalanceSat } = this.channel;
    const total = localBalanceSat + remoteBalanceSat;
    return total === 0 ? 0 : localBalanceSat / total;
  }

  /**
   * Outbound liquidity actually usable for a payment: the channel reserve is
   * part of the local balance but can never be spent, and showing it as
   * spendable is the difference between "why did my payment fail" and a
   * number the operator can trust.
   */
  get sendableSat(): number {
    return Math.max(0, this.channel.localBalanceSat - this.channel.localChanReserveSat);
  }

  get health(): LiquidityHealth {
    const ratio = this.localRatio;
    if (ratio <= 0.1 || ratio >= 0.9) return 'depleted';
    if (ratio < 0.35) return 'remote-heavy';
    if (ratio > 0.65) return 'local-heavy';
    return 'balanced';
  }

  get healthLabel(): string {
    switch (this.health) {
      case 'depleted':
        return this.localRatio >= 0.9 ? 'Low inbound' : 'Low outbound';
      case 'remote-heavy':
        return 'Inbound heavy';
      case 'local-heavy':
        return 'Outbound heavy';
      case 'balanced':
        return 'Balanced';
    }
  }

  get formattedLocal(): string {
    return formatAmount(this.channel.localBalanceSat, this.settings.unit);
  }

  get formattedRemote(): string {
    return formatAmount(this.channel.remoteBalanceSat, this.settings.unit);
  }

  get formattedCapacity(): string {
    return formatAmount(this.channel.capacitySat, this.settings.unit);
  }

  get compactCapacity(): string {
    return formatCompact(this.channel.capacitySat);
  }

  get ratioLabel(): string {
    return formatPercent(this.localRatio);
  }

  get shortPeer(): string {
    return truncateHex(this.channel.remotePubkey, 10, 6);
  }

  get shortChannelPoint(): string {
    return truncateHex(this.channel.channelPoint, 10, 8);
  }

  /** Loop Out moves local balance on-chain, so it needs outbound to spend. */
  get canLoopOut(): boolean {
    return this.channel.active && this.sendableSat >= 250_000;
  }

  /** Loop In refills local balance, so it needs inbound room to receive into. */
  get canLoopIn(): boolean {
    return this.channel.active && this.channel.remoteBalanceSat >= 250_000;
  }

  matches(query: string): boolean {
    if (query === '') return true;
    const needle = query.toLowerCase();
    return (
      this.channel.remoteAlias.toLowerCase().includes(needle) ||
      this.channel.remotePubkey.toLowerCase().includes(needle) ||
      this.channel.chanId.includes(needle) ||
      this.channel.channelPoint.toLowerCase().includes(needle)
    );
  }
}
