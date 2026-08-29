import { makeAutoObservable, runInAction } from 'mobx';

import type { LightningTransport } from '@/lib/lnc';
import type { NodeSummary } from '@/lib/types';

export class NodeStore {
  summary: NodeSummary | null = null;
  loading = false;
  error: string | null = null;
  /** Wall clock captured with the last successful fetch, for relative times. */
  lastFetchedAt: number;

  private inFlight: AbortController | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor(
    private readonly transport: LightningTransport,
    initial: NodeSummary | null,
    now: number,
  ) {
    this.summary = initial;
    this.lastFetchedAt = now;
    makeAutoObservable<this, 'inFlight' | 'timer'>(
      this,
      { inFlight: false, timer: false },
      { autoBind: true },
    );
  }

  get totalBalanceSat(): number {
    if (!this.summary) return 0;
    const { onchainConfirmedSat, localSat } = this.summary.balances;
    return onchainConfirmedSat + localSat;
  }

  /**
   * Share of channel liquidity that is outbound. This is the number an
   * operator watches: drift toward either end means payments start failing in
   * one direction.
   */
  get outboundRatio(): number {
    if (!this.summary) return 0;
    const { localSat, remoteSat } = this.summary.balances;
    const total = localSat + remoteSat;
    return total === 0 ? 0 : localSat / total;
  }

  async refresh(): Promise<void> {
    // A refresh landing while another is in flight would race; the newest
    // request always wins and the older one is cancelled.
    this.inFlight?.abort();
    const controller = new AbortController();
    this.inFlight = controller;

    runInAction(() => {
      this.loading = true;
      this.error = null;
    });

    try {
      const summary = await this.transport.getInfo(controller.signal);
      runInAction(() => {
        this.summary = summary;
        this.lastFetchedAt = Date.now();
        this.loading = false;
      });
    } catch (error) {
      if (controller.signal.aborted) return;
      runInAction(() => {
        this.error = error instanceof Error ? error.message : 'Failed to reach the node';
        this.loading = false;
      });
    } finally {
      if (this.inFlight === controller) this.inFlight = null;
    }
  }

  startPolling(intervalMs = 15_000): void {
    this.stopPolling();
    this.timer = setInterval(() => void this.refresh(), intervalMs);
  }

  stopPolling(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  dispose(): void {
    this.stopPolling();
    this.inFlight?.abort();
    this.inFlight = null;
  }
}
