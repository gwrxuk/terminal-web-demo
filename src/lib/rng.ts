/**
 * Deterministic PRNG (mulberry32).
 *
 * The demo node is generated from a fixed seed so that SSR output, client
 * hydration, unit tests and Playwright assertions all see the same numbers.
 * Anything non-deterministic here shows up as a hydration mismatch.
 */
export function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randInt(rng: () => number, min: number, max: number): number {
  return Math.floor(rng() * (max - min + 1)) + min;
}

export function pick<T>(rng: () => number, items: readonly T[]): T {
  const item = items[Math.floor(rng() * items.length)];
  if (item === undefined) throw new Error('pick() called with an empty array');
  return item;
}

/** Deterministic 64-hex-char id derived from a seed and index. */
export function hexId(rng: () => number, length: number): string {
  const chars = '0123456789abcdef';
  let out = '';
  for (let i = 0; i < length; i += 1) out += chars[Math.floor(rng() * 16)];
  return out;
}
