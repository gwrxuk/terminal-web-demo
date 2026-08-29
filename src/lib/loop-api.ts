import type { Swap, SwapKind, SwapQuote } from '@/lib/types';

/**
 * REST client for the Loop endpoints.
 *
 * Kept separate from the LNC transport on purpose: swap terms and quotes come
 * from Lightning Labs' hosted services over plain HTTPS, while channel state
 * comes from the operator's own node over the tunnel. They fail independently
 * and the UI has to say which one is down.
 */

export class LoopApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = 'LoopApiError';
  }
}

async function readJson<T>(response: Response): Promise<T> {
  const text = await response.text();
  let body: unknown = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    throw new LoopApiError('Loop service returned a malformed response', response.status);
  }
  if (!response.ok) {
    const message =
      typeof body === 'object' && body !== null && 'error' in body
        ? String((body as { error: unknown }).error)
        : `Loop request failed (${response.status})`;
    throw new LoopApiError(message, response.status);
  }
  return body as T;
}

export interface LoopApi {
  quote(kind: SwapKind, amountSat: number, signal?: AbortSignal): Promise<SwapQuote>;
  listSwaps(signal?: AbortSignal): Promise<Swap[]>;
  createSwap(kind: SwapKind, amountSat: number, channelPoints: string[]): Promise<Swap>;
}

export function createLoopApi(
  baseUrl = '',
  fetchImpl: typeof fetch = globalThis.fetch.bind(globalThis),
): LoopApi {
  return {
    async quote(kind, amountSat, signal) {
      const params = new URLSearchParams({ kind, amountSat: String(amountSat) });
      const response = await fetchImpl(`${baseUrl}/api/loop/quote?${params}`, {
        signal: signal ?? null,
        cache: 'no-store',
      });
      return readJson<SwapQuote>(response);
    },

    async listSwaps(signal) {
      const response = await fetchImpl(`${baseUrl}/api/loop/swaps`, {
        signal: signal ?? null,
        cache: 'no-store',
      });
      const body = await readJson<{ swaps: Swap[] }>(response);
      return body.swaps;
    },

    async createSwap(kind, amountSat, channelPoints) {
      const response = await fetchImpl(`${baseUrl}/api/loop/swaps`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ kind, amountSat, channelPoints }),
      });
      return readJson<Swap>(response);
    },
  };
}
