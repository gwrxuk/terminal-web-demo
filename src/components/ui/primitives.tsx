'use client';

import styled from '@emotion/styled';

export const Stack = styled.div<{ gap?: number }>`
  display: flex;
  flex-direction: column;
  gap: ${({ theme, gap = 4 }) => theme.space(gap)};
`;

export const Row = styled.div<{ gap?: number; align?: string; justify?: string; wrap?: boolean }>`
  display: flex;
  align-items: ${({ align = 'center' }) => align};
  justify-content: ${({ justify = 'flex-start' }) => justify};
  flex-wrap: ${({ wrap }) => (wrap ? 'wrap' : 'nowrap')};
  gap: ${({ theme, gap = 3 }) => theme.space(gap)};
`;

export const Card = styled.section`
  background: ${({ theme }) => theme.color.surface};
  border: 1px solid ${({ theme }) => theme.color.border};
  border-radius: ${({ theme }) => theme.radius.lg};
  padding: ${({ theme }) => theme.space(5)};
`;

export const CardHeading = styled.h2`
  margin: 0 0 ${({ theme }) => theme.space(4)};
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: ${({ theme }) => theme.color.textMuted};
`;

export const PageTitle = styled.h1`
  margin: 0;
  font-size: 22px;
  font-weight: 650;
  letter-spacing: -0.01em;
`;

export const Muted = styled.span`
  color: ${({ theme }) => theme.color.textMuted};
`;

export const Mono = styled.span`
  font-family: ${({ theme }) => theme.font.mono};
  font-variant-numeric: tabular-nums;
`;

export const Button = styled.button<{ variant?: 'primary' | 'ghost' | 'danger' }>`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: ${({ theme }) => theme.space(2)};
  padding: ${({ theme }) => `${theme.space(2)} ${theme.space(4)}`};
  font: inherit;
  font-weight: 550;
  border-radius: ${({ theme }) => theme.radius.md};
  cursor: pointer;
  transition: background 120ms ease, border-color 120ms ease, opacity 120ms ease;

  border: 1px solid
    ${({ theme, variant = 'primary' }) =>
      variant === 'primary' ? theme.color.accent : theme.color.border};
  background: ${({ theme, variant = 'primary' }) =>
    variant === 'primary'
      ? theme.color.accent
      : variant === 'danger'
        ? 'transparent'
        : theme.color.surfaceRaised};
  color: ${({ theme, variant = 'primary' }) =>
    variant === 'primary'
      ? '#1a1206'
      : variant === 'danger'
        ? theme.color.danger
        : theme.color.text};

  &:hover:not(:disabled) {
    border-color: ${({ theme, variant = 'primary' }) =>
      variant === 'primary' ? theme.color.accent : theme.color.borderStrong};
    filter: brightness(1.08);
  }

  &:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
`;

export const Input = styled.input`
  width: 100%;
  padding: ${({ theme }) => `${theme.space(2.5)} ${theme.space(3)}`};
  font: inherit;
  font-family: ${({ theme }) => theme.font.mono};
  color: ${({ theme }) => theme.color.text};
  background: ${({ theme }) => theme.color.bg};
  border: 1px solid ${({ theme }) => theme.color.border};
  border-radius: ${({ theme }) => theme.radius.md};

  &::placeholder {
    color: ${({ theme }) => theme.color.textFaint};
  }
  &:focus {
    border-color: ${({ theme }) => theme.color.accent};
  }
  &[aria-invalid='true'] {
    border-color: ${({ theme }) => theme.color.danger};
  }
`;

export const FieldLabel = styled.label`
  display: block;
  margin-bottom: ${({ theme }) => theme.space(2)};
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: ${({ theme }) => theme.color.textMuted};
`;

export const HelpText = styled.p<{ tone?: 'muted' | 'danger' }>`
  margin: ${({ theme }) => theme.space(2)} 0 0;
  font-size: 12px;
  color: ${({ theme, tone = 'muted' }) =>
    tone === 'danger' ? theme.color.danger : theme.color.textMuted};
`;

export type BadgeTone = 'neutral' | 'success' | 'warning' | 'danger' | 'accent';

export const Badge = styled.span<{ tone?: BadgeTone }>`
  display: inline-flex;
  align-items: center;
  gap: ${({ theme }) => theme.space(1.5)};
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.02em;
  white-space: nowrap;
  border: 1px solid;

  ${({ theme, tone = 'neutral' }) => {
    const map = {
      neutral: theme.color.textMuted,
      success: theme.color.success,
      warning: theme.color.warning,
      danger: theme.color.danger,
      accent: theme.color.accent,
    } as const;
    const color = map[tone];
    return `color: ${color}; border-color: ${color}44; background: ${color}18;`;
  }}
`;

export const Table = styled.table`
  width: 100%;
  border-collapse: collapse;
  font-variant-numeric: tabular-nums;

  th,
  td {
    text-align: left;
    padding: ${({ theme }) => `${theme.space(2.5)} ${theme.space(3)}`};
    border-bottom: 1px solid ${({ theme }) => theme.color.border};
  }

  th {
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: ${({ theme }) => theme.color.textMuted};
    white-space: nowrap;
  }

  td.numeric,
  th.numeric {
    text-align: right;
    font-family: ${({ theme }) => theme.font.mono};
  }

  tbody tr:last-of-type td {
    border-bottom: none;
  }
`;

/** Tables are the widest thing in the app; they scroll, the page never does. */
export const TableScroll = styled.div`
  overflow-x: auto;
  margin: 0 -${({ theme }) => theme.space(5)};
  padding: 0 ${({ theme }) => theme.space(5)};
`;

export const SortButton = styled.button<{ active?: boolean }>`
  all: unset;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: ${({ theme, active }) => (active ? theme.color.text : 'inherit')};

  &:hover {
    color: ${({ theme }) => theme.color.text};
  }
`;

export const Skeleton = styled.div<{ width?: string; height?: string }>`
  width: ${({ width = '100%' }) => width};
  height: ${({ height = '14px' }) => height};
  border-radius: ${({ theme }) => theme.radius.sm};
  background: linear-gradient(
    90deg,
    ${({ theme }) => theme.color.surfaceRaised} 25%,
    ${({ theme }) => theme.color.border} 37%,
    ${({ theme }) => theme.color.surfaceRaised} 63%
  );
  background-size: 400% 100%;
  animation: twd-shimmer 1.4s ease infinite;

  @keyframes twd-shimmer {
    0% {
      background-position: 100% 50%;
    }
    100% {
      background-position: 0 50%;
    }
  }
`;

export const Empty = styled.div`
  padding: ${({ theme }) => theme.space(10)} ${({ theme }) => theme.space(4)};
  text-align: center;
  color: ${({ theme }) => theme.color.textMuted};
`;
