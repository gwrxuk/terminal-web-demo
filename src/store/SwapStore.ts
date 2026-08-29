import { makeAutoObservable, runInAction } from 'mobx';

import { parseSatInput } from '@/lib/format';
import type { LoopApi } from '@/lib/loop-api';
import type { Swap, SwapKind, SwapQuote } from '@/lib/types';

export type SwapStep = 'configure' | 'review' | 'submitting' | 'done';

const PENDING_STATES = new Set<Swap['state']>([
  'INITIATED',
  'HTLC_PUBLISHED',
  'PREIMAGE_REVEALED',
]);

/**
 * Drives the Loop wizard and the swap history table.
 *
 * The wizard is a small explicit state machine rather than a pile of booleans:
 * a swap moves money, so "which step am I on, and is the quote I am about to
 * commit to still the one on screen" has to be unambiguous. Editing the amount
 * after a quote invalidates it and walks the user back to `configure`.
 */
export class SwapStore {
  step: SwapStep = 'configure';
  kind: SwapKind = 'LOOP_OUT';
  amountInput = '1000000';
  selectedChannelPoints: string[] = [];

  quote: SwapQuote | null = null;
  quoting = false;
  quoteError: string | null = null;

  swaps: Swap[] = [];
  submitting = false;
  submitError: string | null = null;
  lastSubmitted: Swap | null = null;

  private quoteRequest: AbortController | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor(
    private readonly api: LoopApi,
    initial: Swap[] = [],
  ) {
    this.swaps = initial;
    makeAutoObservable<this, 'quoteRequest' | 'timer'>(
      this,
      { quoteRequest: false, timer: false },
      { autoBind: true },
    );
  }

  get amountSat(): number | null {
    return parseSatInput(this.amountInput);
  }

  get amountError(): string | null {
    if (this.amountInput.trim() === '') return 'Enter an amount';
    if (this.amountSat === null) return 'Amount must be a whole number of sats';
    if (this.amountSat < 250_000) return 'Minimum swap is 250,000 sats';
    if (this.amountSat > 5_000_000) return 'Maximum swap is 5,000,000 sats';
    return null;
  }

  get canQuote(): boolean {
    return this.amountError === null && !this.quoting;
  }

  get totalCostSat(): number | null {
    if (!this.quote) return null;
    return this.quote.kind === 'LOOP_OUT'
      ? this.quote.amountSat + this.quote.totalFeeSat
      : this.quote.amountSat;
  }

  /** Fee as a share of the amount — the number that decides "is this worth it". */
  get feePercent(): number | null {
    if (!this.quote || this.quote.amountSat === 0) return null;
    return this.quote.totalFeeSat / this.quote.amountSat;
  }

  get pendingSwaps(): Swap[] {
    return this.swaps.filter((swap) => PENDING_STATES.has(swap.state));
  }

  get hasPending(): boolean {
    return this.pendingSwaps.length > 0;
  }

  setKind(kind: SwapKind): void {
    if (this.kind === kind) return;
    this.kind = kind;
    this.invalidateQuote();
  }

  setAmountInput(value: string): void {
    this.amountInput = value;
    this.invalidateQuote();
  }

  toggleChannel(channelPoint: string): void {
    this.selectedChannelPoints = this.selectedChannelPoints.includes(channelPoint)
      ? this.selectedChannelPoints.filter((p) => p !== channelPoint)
      : [...this.selectedChannelPoints, channelPoint];
    this.invalidateQuote();
  }

  /**
   * Any change to the swap parameters drops the quote and returns to step one.
   * Without this the review screen could show a fee computed for a different
   * amount than the one about to be submitted.
   */
  private invalidateQuote(): void {
    this.quote = null;
    this.quoteError = null;
    this.step = 'configure';
    this.quoteRequest?.abort();
    this.quoteRequest = null;
  }

  async requestQuote(): Promise<void> {
    const amountSat = this.amountSat;
    if (amountSat === null || this.amountError !== null) return;

    this.quoteRequest?.abort();
    const controller = new AbortController();
    this.quoteRequest = controller;

    runInAction(() => {
      this.quoting = true;
      this.quoteError = null;
    });

    try {
      const quote = await this.api.quote(this.kind, amountSat, controller.signal);
      runInAction(() => {
        this.quote = quote;
        this.quoting = false;
        this.step = 'review';
      });
    } catch (error) {
      if (controller.signal.aborted) return;
      runInAction(() => {
        this.quoting = false;
        this.quoteError =
          error instanceof Error ? error.message : 'Could not reach the Loop service';
      });
    } finally {
      if (this.quoteRequest === controller) this.quoteRequest = null;
    }
  }

  backToConfigure(): void {
    this.step = 'configure';
  }

  async submit(): Promise<void> {
    if (!this.quote || this.submitting) return;
    const { kind, amountSat } = this.quote;

    runInAction(() => {
      this.submitting = true;
      this.submitError = null;
      this.step = 'submitting';
    });

    try {
      const swap = await this.api.createSwap(kind, amountSat, [
        ...this.selectedChannelPoints,
      ]);
      runInAction(() => {
        this.swaps = [swap, ...this.swaps];
        this.lastSubmitted = swap;
        this.submitting = false;
        this.step = 'done';
      });
      this.startPolling();
    } catch (error) {
      runInAction(() => {
        this.submitting = false;
        this.step = 'review';
        this.submitError =
          error instanceof Error ? error.message : 'Failed to start the swap';
      });
    }
  }

  reset(): void {
    this.step = 'configure';
    this.quote = null;
    this.quoteError = null;
    this.submitError = null;
    this.lastSubmitted = null;
  }

  async refreshSwaps(): Promise<void> {
    try {
      const swaps = await this.api.listSwaps();
      runInAction(() => {
        this.swaps = swaps;
      });
      // Polling exists only to watch in-flight swaps settle; once nothing is
      // pending it stops on its own rather than hitting the service forever.
      if (!this.hasPending) this.stopPolling();
    } catch {
      /* a failed poll is not worth surfacing; the next one may succeed */
    }
  }

  startPolling(intervalMs = 2_000): void {
    this.stopPolling();
    this.timer = setInterval(() => void this.refreshSwaps(), intervalMs);
  }

  stopPolling(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  dispose(): void {
    this.stopPolling();
    this.quoteRequest?.abort();
    this.quoteRequest = null;
  }
}
