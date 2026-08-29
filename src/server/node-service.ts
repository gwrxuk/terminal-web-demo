import 'server-only';

import { createRng, hexId, pick, randInt } from '@/lib/rng';
import type {
  Channel,
  LoopTerms,
  NodeSummary,
  Swap,
  SwapKind,
  SwapQuote,
} from '@/lib/types';

/**
 * In-process stand-in for litd + the Loop server.
 *
 * In Terminal Web this data comes from two places: channel/balance state over
 * an LNC tunnel to the operator's own litd, and swap terms/quotes from Lightning
 * Labs' REST services. Both are behind interfaces (`LightningTransport`,
 * `loopApi`) so the swap in is mechanical; this module is what the demo binds to
 * so the app runs with no node and no network.
 */

const SEED = 0x10c4a1;
const BLOCK_HEIGHT_AT_EPOCH = 878_400;
/** ~10 minutes per block, used to make the tip advance while the demo runs. */
const MS_PER_BLOCK = 600_000;
const EPOCH_MS = Date.UTC(2025, 0, 1);

const PEERS = [
  'ACINQ',
  'Bitfinex',
  'Boltz',
  'CoinGate',
  'Kraken 🐙',
  'LOOP',
  'Magma',
  'OpenNode',
  'River Financial',
  'Voltage.cloud',
  'WalletOfSatoshi.com',
  'Zeus',
  'bfx-lnd0',
  'lnd-01.ln.dev',
  'ln.bitrefill.com',
  'satoshis.place',
  'NiceHash',
  'LightningTipBot',
] as const;

let channelCache: Channel[] | null = null;

function buildChannels(): Channel[] {
  const rng = createRng(SEED);
  const channels: Channel[] = [];

  for (let i = 0; i < 18; i += 1) {
    const capacitySat = pick(rng, [
      500_000, 1_000_000, 2_000_000, 4_000_000, 5_000_000, 10_000_000, 16_777_215,
    ]);
    // Skew the split so the operator has a realistic mix: a few depleted
    // channels, a few remote-heavy ones, most somewhere in the middle.
    const ratio = pick(rng, [0.02, 0.08, 0.21, 0.35, 0.46, 0.5, 0.58, 0.71, 0.89, 0.97]);
    const localChanReserveSat = Math.floor(capacitySat * 0.01);
    const localBalanceSat = Math.floor(capacitySat * ratio);
    const remoteBalanceSat = capacitySat - localBalanceSat - 1_500; // commit fee

    channels.push({
      channelPoint: `${hexId(rng, 64)}:${randInt(rng, 0, 2)}`,
      chanId: String(randInt(rng, 800_000, 899_999) * 1_000_000_000),
      remotePubkey: `0${randInt(rng, 2, 3)}${hexId(rng, 64)}`,
      remoteAlias: PEERS[i % PEERS.length] ?? `peer-${i}`,
      capacitySat,
      localBalanceSat,
      remoteBalanceSat,
      localChanReserveSat,
      active: i !== 4 && i !== 13,
      isPrivate: i === 7 || i === 16,
      uptimeRatio: Number((0.82 + rng() * 0.18).toFixed(4)),
      numUpdates: randInt(rng, 40, 24_000),
      totalSatoshisSent: randInt(rng, 0, capacitySat * 3),
      totalSatoshisReceived: randInt(rng, 0, capacitySat * 3),
      feeRatePpm: pick(rng, [1, 20, 50, 100, 250, 500, 1_000]),
      baseFeeMsat: pick(rng, [0, 1_000]),
    });
  }

  return channels;
}

export function listChannels(): Channel[] {
  channelCache ??= buildChannels();
  return channelCache;
}

export function currentBlockHeight(now = Date.now()): number {
  return BLOCK_HEIGHT_AT_EPOCH + Math.floor((now - EPOCH_MS) / MS_PER_BLOCK);
}

export function getNodeSummary(now = Date.now()): NodeSummary {
  const channels = listChannels();
  const active = channels.filter((c) => c.active);

  const localSat = active.reduce(
    (sum, c) => sum + Math.max(0, c.localBalanceSat - c.localChanReserveSat),
    0,
  );
  const remoteSat = active.reduce((sum, c) => sum + c.remoteBalanceSat, 0);

  return {
    alias: 'terminal-demo',
    pubkey: '03a1c4f9d2e7b6058c19f4d3a7e2b8c5d0f1937a4e6b2c8d5f0a3e7b9c1d4f6a82',
    version: '0.18.5-beta commit=v0.18.5-beta',
    network: 'mainnet',
    blockHeight: currentBlockHeight(now),
    syncedToChain: true,
    numPeers: new Set(active.map((c) => c.remotePubkey)).size,
    numActiveChannels: active.length,
    numInactiveChannels: channels.length - active.length,
    numPendingChannels: 1,
    balances: {
      onchainConfirmedSat: 4_182_907,
      onchainUnconfirmedSat: 0,
      localSat,
      remoteSat,
      pendingOpenLocalSat: 2_000_000,
    },
    updatedAt: new Date(now).toISOString(),
  };
}

/* ---------------------------------------------------------------- Loop ---- */

export const LOOP_TERMS: LoopTerms = {
  minSwapAmountSat: 250_000,
  maxSwapAmountSat: 5_000_000,
};

export class QuoteError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = 'QuoteError';
  }
}

/**
 * Fee model: Loop charges a percentage swap fee plus the on-chain cost of the
 * HTLC sweep, and Loop Out additionally pays off-chain routing to the server.
 * The numbers are made up; the shape is what the UI has to render.
 */
export function quoteSwap(kind: SwapKind, amountSat: number): SwapQuote {
  if (!Number.isFinite(amountSat) || !Number.isInteger(amountSat)) {
    throw new QuoteError('amountSat must be a whole number of satoshis', 400);
  }
  if (amountSat < LOOP_TERMS.minSwapAmountSat || amountSat > LOOP_TERMS.maxSwapAmountSat) {
    throw new QuoteError(
      `amountSat must be between ${LOOP_TERMS.minSwapAmountSat} and ${LOOP_TERMS.maxSwapAmountSat}`,
      422,
    );
  }

  const swapFeeSat = Math.ceil(amountSat * 0.0005) + 50;
  const routingFeeSat = kind === 'LOOP_OUT' ? Math.ceil(amountSat * 0.0004) : 0;
  const onchainFeeSat = kind === 'LOOP_OUT' ? 6_800 : 9_400;

  return {
    kind,
    amountSat,
    swapFeeSat,
    routingFeeSat,
    onchainFeeSat,
    totalFeeSat: swapFeeSat + routingFeeSat + onchainFeeSat,
    expiresInSec: 60,
    minAmountSat: LOOP_TERMS.minSwapAmountSat,
    maxAmountSat: LOOP_TERMS.maxSwapAmountSat,
  };
}

/**
 * Swap progress is a pure function of elapsed time rather than a chain of
 * timers. That keeps it correct across module reloads in dev, survives the
 * process being idle, and makes the transitions trivially unit-testable.
 */
export function stateForElapsed(elapsedMs: number, willFail: boolean): Swap['state'] {
  if (elapsedMs < 3_000) return 'INITIATED';
  if (elapsedMs < 9_000) return 'HTLC_PUBLISHED';
  if (willFail) return 'FAILED';
  if (elapsedMs < 15_000) return 'PREIMAGE_REVEALED';
  return 'SUCCESS';
}

interface StoredSwap {
  id: string;
  kind: SwapKind;
  amountSat: number;
  totalFeeSat: number;
  channelPoints: string[];
  createdAtMs: number;
  willFail: boolean;
}

const swaps = new Map<string, StoredSwap>();
let swapCounter = 0;

function seedHistory(now: number): void {
  if (swaps.size > 0) return;
  const seeded: Array<[SwapKind, number, number, boolean]> = [
    ['LOOP_OUT', 1_500_000, 86_400_000, false],
    ['LOOP_IN', 2_000_000, 172_800_000, false],
    ['LOOP_OUT', 500_000, 259_200_000, true],
  ];
  for (const [kind, amountSat, agoMs, willFail] of seeded) {
    swapCounter += 1;
    const id = `swap-seed-${swapCounter}`;
    swaps.set(id, {
      id,
      kind,
      amountSat,
      totalFeeSat: quoteSwap(kind, amountSat).totalFeeSat,
      channelPoints: [],
      createdAtMs: now - agoMs,
      willFail,
    });
  }
}

function hydrate(stored: StoredSwap, now: number): Swap {
  const elapsed = now - stored.createdAtMs;
  const state = stateForElapsed(elapsed, stored.willFail);
  return {
    id: stored.id,
    kind: stored.kind,
    amountSat: stored.amountSat,
    totalFeeSat: stored.totalFeeSat,
    state,
    channelPoints: stored.channelPoints,
    createdAt: new Date(stored.createdAtMs).toISOString(),
    updatedAt: new Date(Math.min(now, stored.createdAtMs + 15_000)).toISOString(),
    ...(state === 'FAILED'
      ? { failureReason: 'swap server did not publish the HTLC before the timeout' }
      : {}),
  };
}

export function listSwaps(now = Date.now()): Swap[] {
  seedHistory(now);
  return [...swaps.values()]
    .map((s) => hydrate(s, now))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function createSwap(
  kind: SwapKind,
  amountSat: number,
  channelPoints: string[] = [],
  now = Date.now(),
): Swap {
  const quote = quoteSwap(kind, amountSat);
  seedHistory(now);
  swapCounter += 1;
  const stored: StoredSwap = {
    id: `swap-${swapCounter}-${amountSat}`,
    kind,
    amountSat,
    totalFeeSat: quote.totalFeeSat,
    channelPoints,
    createdAtMs: now,
    // One in five demo swaps fails, so the failure path is reachable by hand.
    willFail: swapCounter % 5 === 0,
  };
  swaps.set(stored.id, stored);
  return hydrate(stored, now);
}

/** Test seam: drops all in-memory swap state. */
export function __resetSwaps(): void {
  swaps.clear();
  swapCounter = 0;
}
