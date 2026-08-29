'use client';

import styled from '@emotion/styled';
import type { ReactNode } from 'react';

import { Button } from './primitives';

const Wrapper = styled.div<{ tone: 'danger' | 'warning' | 'info' }>`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: ${({ theme }) => theme.space(4)};
  padding: ${({ theme }) => `${theme.space(3)} ${theme.space(4)}`};
  border-radius: ${({ theme }) => theme.radius.md};
  border: 1px solid;
  font-size: 13px;

  ${({ theme, tone }) => {
    const color =
      tone === 'danger'
        ? theme.color.danger
        : tone === 'warning'
          ? theme.color.warning
          : theme.color.textMuted;
    return `color: ${color}; border-color: ${color}55; background: ${color}12;`;
  }}
`;

/**
 * A failure the operator can act on: what broke, and the one button that
 * retries it. Errors are announced politely so a screen reader picks them up
 * without interrupting whatever the user is doing.
 */
export function Notice({
  tone = 'danger',
  children,
  onRetry,
  retryLabel = 'Retry',
}: {
  tone?: 'danger' | 'warning' | 'info';
  children: ReactNode;
  onRetry?: () => void;
  retryLabel?: string;
}) {
  return (
    <Wrapper tone={tone} role="alert" aria-live="polite" data-testid="notice">
      <span>{children}</span>
      {onRetry && (
        <Button variant="ghost" onClick={onRetry} style={{ flexShrink: 0 }}>
          {retryLabel}
        </Button>
      )}
    </Wrapper>
  );
}
