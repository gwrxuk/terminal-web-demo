/**
 * Domain types.
 *
 * These mirror the shapes returned by lnd/litd RPCs (`lnrpc.GetInfoResponse`,
 * `lnrpc.ListChannelsResponse`, `looprpc.SwapStatus`) but are normalised for the
 * UI: amounts are numbers of satoshis rather than string-encoded int64s, and
 * snake_case protobuf fields are camelCased at the transport boundary.
 */

export type Network = 'mainnet' | 'testnet' | 'regtest';

export interface NodeBalances {
  onchainConfirmedSat: number;
  onchainUnconfirmedSat: number;
  /** Outbound liquidity: what this node can send. */
  localSat: number;
  /** Inbound liquidity: what this node can receive. */
  remoteSat: number;
  pendingOpenLocalSat: number;
}

export interface NodeSummary {
  alias: string;
  pubkey: string;
  version: string;
  network: Network;
  blockHeight: number;
  syncedToChain: boolean;
  numPeers: number;
  numActiveChannels: number;
  numInactiveChannels: number;
  numPendingChannels: number;
  balances: NodeBalances;
  /** ISO timestamp of when this snapshot was produced. */
  updatedAt: string;
}

export interface Channel {
  /** `<funding txid>:<output index>` — the stable identity of a channel. */
  channelPoint: string;
  chanId: string;
  remotePubkey: string;
  remoteAlias: string;
  capacitySat: number;
  localBalanceSat: number;
  remoteBalanceSat: number;
  /** Reserve the local node must keep; not spendable outbound liquidity. */
  localChanReserveSat: number;
  active: boolean;
  isPrivate: boolean;
  /** 0..1 */
  uptimeRatio: number;
  numUpdates: number;
  totalSatoshisSent: number;
  totalSatoshisReceived: number;
  feeRatePpm: number;
  baseFeeMsat: number;
}

export type SwapKind = 'LOOP_OUT' | 'LOOP_IN';

/**
 * Loop swap lifecycle, trimmed to the states an operator actually reacts to.
 * See looprpc.SwapState for the full set.
 */
export type SwapState =
  | 'INITIATED'
  | 'HTLC_PUBLISHED'
  | 'PREIMAGE_REVEALED'
  | 'SUCCESS'
  | 'FAILED';

export interface SwapQuote {
  kind: SwapKind;
  amountSat: number;
  swapFeeSat: number;
  routingFeeSat: number;
  onchainFeeSat: number;
  /** swapFee + routingFee + onchainFee */
  totalFeeSat: number;
  /** Seconds the server holds this quote. */
  expiresInSec: number;
  minAmountSat: number;
  maxAmountSat: number;
}

export interface Swap {
  id: string;
  kind: SwapKind;
  amountSat: number;
  totalFeeSat: number;
  state: SwapState;
  /** Channel points the swap was scoped to, empty for "any channel". */
  channelPoints: string[];
  createdAt: string;
  updatedAt: string;
  failureReason?: string;
}

export interface LoopTerms {
  minSwapAmountSat: number;
  maxSwapAmountSat: number;
}
