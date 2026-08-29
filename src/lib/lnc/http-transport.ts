import type { Channel, NodeSummary } from '@/lib/types';
import type {
  ConnectionStatus,
  LightningTransport,
  LncCredentials,
  Unsubscribe,
} from './types';

/**
 * Reads node state over this app's own REST routes.
 *
 * Two jobs: it powers the public demo (no litd required), and it is the
 * transport unit tests inject, since it can be pointed at a stub `fetch`.
 */
export class HttpTransport implements LightningTransport {
  private _status: ConnectionStatus = 'idle';
  private _lastError: Error | null = null;
  private listeners = new Set<(status: ConnectionStatus) => void>();

  constructor(
    private readonly baseUrl = '',
    private readonly fetchImpl: typeof fetch = globalThis.fetch.bind(globalThis),
    /** Simulated tunnel handshake latency; 0 in tests. */
    private readonly connectDelayMs = 450,
    /**
     * Forwarded to the API routes as `?simulate=`. Lets the demo (and the
     * Playwright suite) drive the failure states from the address bar without
     * stubbing the network.
     */
    private readonly simulate: string | null = null,
  ) {}

  get status(): ConnectionStatus {
    return this._status;
  }

  get lastError(): Error | null {
    return this._lastError;
  }

  onStatusChange(listener: (status: ConnectionStatus) => void): Unsubscribe {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private setStatus(status: ConnectionStatus, error: Error | null = null): void {
    this._status = status;
    this._lastError = error;
    for (const listener of this.listeners) listener(status);
  }

  async connect(credentials: LncCredentials): Promise<void> {
    // litd rejects malformed phrases before any network round trip; mirror that
    // so the form shows the same failure the real tunnel would.
    if (credentials.pairingPhrase.trim().split(/\s+/).length < 2) {
      const error = new Error('A pairing phrase is at least two words.');
      this.setStatus('error', error);
      throw error;
    }

    this.setStatus('connecting');
    try {
      if (this.connectDelayMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, this.connectDelayMs));
      }
      await this.getInfo();
      this.setStatus('connected');
    } catch (error) {
      const err = error instanceof Error ? error : new Error(String(error));
      this.setStatus('error', err);
      throw err;
    }
  }

  disconnect(): void {
    this.setStatus('idle');
  }

  async getInfo(signal?: AbortSignal): Promise<NodeSummary> {
    return this.get<NodeSummary>('/api/node/summary', signal);
  }

  async listChannels(signal?: AbortSignal): Promise<Channel[]> {
    const body = await this.get<{ channels: Channel[] }>('/api/channels', signal);
    return body.channels;
  }

  private async get<T>(path: string, signal?: AbortSignal): Promise<T> {
    const url = this.simulate
      ? `${this.baseUrl}${path}?simulate=${encodeURIComponent(this.simulate)}`
      : `${this.baseUrl}${path}`;
    const response = await this.fetchImpl(url, {
      signal: signal ?? null,
      headers: { accept: 'application/json' },
      cache: 'no-store',
    });
    if (!response.ok) {
      throw new Error(`${path} failed: ${response.status} ${response.statusText}`);
    }
    return (await response.json()) as T;
  }
}
