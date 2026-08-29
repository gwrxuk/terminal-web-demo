export type Unit = 'sat' | 'btc';

const SATS_PER_BTC = 100_000_000;

/**
 * Amounts are formatted with an explicit locale so the server and the browser
 * agree; `toLocaleString()` with no locale reads the host's default and will
 * silently produce a hydration mismatch on a machine set to, say, de-DE.
 */
const satFormatter = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const btcFormatter = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 8,
  maximumFractionDigits: 8,
});

export function formatAmount(sat: number, unit: Unit): string {
  if (unit === 'btc') return btcFormatter.format(sat / SATS_PER_BTC);
  return satFormatter.format(Math.round(sat));
}

export function unitLabel(unit: Unit): string {
  return unit === 'btc' ? 'BTC' : 'sats';
}

/** `1_234_567` -> `1.23M`. Used where column width matters more than precision. */
export function formatCompact(sat: number): string {
  const abs = Math.abs(sat);
  if (abs >= 1_000_000) return `${(sat / 1_000_000).toFixed(2)}M`;
  if (abs >= 1_000) return `${(sat / 1_000).toFixed(1)}k`;
  return String(Math.round(sat));
}

export function formatPercent(ratio: number, digits = 0): string {
  return `${(ratio * 100).toFixed(digits)}%`;
}

/** Middle-truncate a pubkey or channel point: `03a1c4f9…d4f6a82`. */
export function truncateHex(value: string, head = 8, tail = 6): string {
  if (value.length <= head + tail + 1) return value;
  return `${value.slice(0, head)}…${value.slice(-tail)}`;
}

/**
 * Relative time, computed against an explicitly passed `now`. Reading the clock
 * inside a render is the other classic source of hydration mismatch, so callers
 * pass the value they hydrated with.
 */
export function formatRelativeTime(iso: string, now: number): string {
  const deltaSec = Math.round((now - new Date(iso).getTime()) / 1000);
  if (deltaSec < 5) return 'just now';
  if (deltaSec < 60) return `${deltaSec}s ago`;
  if (deltaSec < 3_600) return `${Math.floor(deltaSec / 60)}m ago`;
  if (deltaSec < 86_400) return `${Math.floor(deltaSec / 3_600)}h ago`;
  return `${Math.floor(deltaSec / 86_400)}d ago`;
}

export function parseSatInput(raw: string): number | null {
  const cleaned = raw.replace(/[,_\s]/g, '');
  if (cleaned === '') return null;
  if (!/^\d+$/.test(cleaned)) return null;
  const value = Number(cleaned);
  return Number.isSafeInteger(value) ? value : null;
}
