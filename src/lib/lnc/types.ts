import type { Channel, NodeSummary } from '@/lib/types';

export type ConnectionStatus = 'idle' | 'connecting' | 'connected' | 'error';

/** Credentials an operator pastes in to open an LNC tunnel to their own litd. */
export interface LncCredentials {
  pairingPhrase: string;
  mailboxHost: string;
}

export type Unsubscribe = () => void;

/**
 * The seam between the app and however it reaches a node.
 *
 * Terminal Web's real implementation wraps `@lightninglabs/lnc-web`, which runs
 * a WASM client in the browser and tunnels gRPC to the operator's litd. Nothing
 * above this interface knows that: stores depend on `LightningTransport`, so the
 * WASM client can be swapped for the HTTP mock used by the demo and by tests
 * without touching a single store.
 */
export interface LightningTransport {
  readonly status: ConnectionStatus;
  readonly lastError: Error | null;
  connect(credentials: LncCredentials): Promise<void>;
  disconnect(): void;
  onStatusChange(listener: (status: ConnectionStatus) => void): Unsubscribe;

  getInfo(signal?: AbortSignal): Promise<NodeSummary>;
  listChannels(signal?: AbortSignal): Promise<Channel[]>;
}
