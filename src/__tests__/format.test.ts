import {
  formatAmount,
  formatCompact,
  formatRelativeTime,
  parseSatInput,
  truncateHex,
} from '@/lib/format';

describe('formatAmount', () => {
  it('groups satoshis with a fixed locale', () => {
    expect(formatAmount(1_234_567, 'sat')).toBe('1,234,567');
  });

  it('renders BTC at full 8-decimal precision', () => {
    // Trailing zeros matter: operators compare these against block explorers.
    expect(formatAmount(1_234_567, 'btc')).toBe('0.01234567');
    expect(formatAmount(100_000_000, 'btc')).toBe('1.00000000');
  });

  it('rounds fractional satoshis rather than showing them', () => {
    expect(formatAmount(1000.6, 'sat')).toBe('1,001');
  });
});

describe('formatCompact', () => {
  it.each([
    [999, '999'],
    [1_500, '1.5k'],
    [2_500_000, '2.50M'],
    [-1_500, '-1.5k'],
  ])('formats %s as %s', (input, expected) => {
    expect(formatCompact(input)).toBe(expected);
  });
});

describe('truncateHex', () => {
  it('middle-truncates long values', () => {
    expect(truncateHex('0'.repeat(66), 8, 6)).toBe(`${'0'.repeat(8)}…${'0'.repeat(6)}`);
  });

  it('leaves short values untouched', () => {
    expect(truncateHex('abc123')).toBe('abc123');
  });
});

describe('parseSatInput', () => {
  it('accepts grouped digits', () => {
    expect(parseSatInput('1,000,000')).toBe(1_000_000);
    expect(parseSatInput('1 000 000')).toBe(1_000_000);
  });

  it('rejects anything that is not a whole number of sats', () => {
    expect(parseSatInput('0.5')).toBeNull();
    expect(parseSatInput('-100')).toBeNull();
    expect(parseSatInput('1e6')).toBeNull();
    expect(parseSatInput('')).toBeNull();
  });
});

describe('formatRelativeTime', () => {
  const now = Date.UTC(2025, 5, 1, 12, 0, 0);

  it.each([
    [new Date(now - 2_000).toISOString(), 'just now'],
    [new Date(now - 30_000).toISOString(), '30s ago'],
    [new Date(now - 300_000).toISOString(), '5m ago'],
    [new Date(now - 7_200_000).toISOString(), '2h ago'],
    [new Date(now - 172_800_000).toISOString(), '2d ago'],
  ])('formats %s as %s', (iso, expected) => {
    expect(formatRelativeTime(iso, now)).toBe(expected);
  });
});
