'use client';

import styled from '@emotion/styled';

import { formatCompact, formatPercent } from '@/lib/format';

const Track = styled.div<{ height: number }>`
  position: relative;
  display: flex;
  width: 100%;
  height: ${({ height }) => height}px;
  border-radius: 999px;
  overflow: hidden;
  background: ${({ theme }) => theme.color.surfaceRaised};
`;

const Segment = styled.div<{ tone: 'local' | 'remote' }>`
  height: 100%;
  background: ${({ theme, tone }) =>
    tone === 'local' ? theme.color.local : theme.color.remote};
  transition: flex-grow 400ms ease;
`;

/** A hairline at the 50/50 mark: the reference an operator balances against. */
const Midpoint = styled.div`
  position: absolute;
  left: 50%;
  top: 0;
  bottom: 0;
  width: 1px;
  background: ${({ theme }) => theme.color.bg};
  opacity: 0.9;
`;

const Legend = styled.div`
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  font-family: ${({ theme }) => theme.font.mono};
  color: ${({ theme }) => theme.color.textMuted};
`;

const Swatch = styled.span<{ tone: 'local' | 'remote' }>`
  display: inline-block;
  width: 8px;
  height: 8px;
  margin-right: 6px;
  border-radius: 2px;
  background: ${({ theme, tone }) =>
    tone === 'local' ? theme.color.local : theme.color.remote};
`;

export function LiquidityBar({
  localSat,
  remoteSat,
  height = 10,
  showLegend = false,
  label,
}: {
  localSat: number;
  remoteSat: number;
  height?: number;
  showLegend?: boolean;
  label?: string;
}) {
  const total = localSat + remoteSat;
  const localRatio = total === 0 ? 0 : localSat / total;

  return (
    <div>
      <Track
        height={height}
        role="img"
        aria-label={
          label ??
          `${formatPercent(localRatio)} outbound, ${formatPercent(1 - localRatio)} inbound`
        }
      >
        <Segment tone="local" style={{ flexGrow: localSat }} />
        <Segment tone="remote" style={{ flexGrow: remoteSat }} />
        <Midpoint />
      </Track>
      {showLegend && (
        <Legend style={{ marginTop: 8 }}>
          <span>
            <Swatch tone="local" />
            {formatCompact(localSat)} outbound
          </span>
          <span>
            {formatCompact(remoteSat)} inbound
            <Swatch tone="remote" style={{ marginLeft: 6, marginRight: 0 }} />
          </span>
        </Legend>
      )}
    </div>
  );
}
