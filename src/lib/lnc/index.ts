import { HttpTransport } from './http-transport';
import type { LightningTransport } from './types';

export * from './types';
export { HttpTransport } from './http-transport';

/**
 * Picks the transport for the running environment.
 *
 * `NEXT_PUBLIC_LNC_MODE=lnc` is where a real `@lightninglabs/lnc-web` adapter
 * would be constructed — it needs a WASM binary served from the app origin and
 * a browser-only credential store, so it is deliberately not bundled into a
 * demo that has to render on the server.
 */
export function createTransport(
  mode = process.env.NEXT_PUBLIC_LNC_MODE ?? 'http',
): LightningTransport {
  if (mode === 'lnc') {
    throw new Error(
      'LNC transport is not bundled in the demo. Implement LightningTransport ' +
        'over @lightninglabs/lnc-web and return it here.',
    );
  }
  const simulate =
    typeof window === 'undefined'
      ? null
      : new URLSearchParams(window.location.search).get('simulate');

  return new HttpTransport('', undefined, undefined, simulate);
}
