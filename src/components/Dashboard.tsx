'use client';

import styled from '@emotion/styled';
import { observer } from 'mobx-react-lite';
import Link from 'next/link';

import {
  formatAmount,
  formatPercent,
  formatRelativeTime,
  unitLabel,
} from '@/lib/format';
import { useStore } from '@/store/StoreProvider';
import type { LiquidityHealth } from '@/viewmodels/ChannelViewModel';
import { LiquidityBar } from './ui/LiquidityBar';
import { Notice } from './ui/Notice';
import {
  Badge,
  Card,
  CardHeading,
  Mono,
  Muted,
  PageTitle,
  Row,
  Skeleton,
  Stack,
} from './ui/primitives';
import { SwapStateBadge } from './SwapStateBadge';

const Grid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: ${({ theme }) => theme.space(4)};
`;

const TwoColumn = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr);
  gap: ${({ theme }) => theme.space(4)};

  @media (max-width: 1000px) {
    grid-template-columns: minmax(0, 1fr);
  }
`;

const StatValue = styled.div`
  font-family: ${({ theme }) => theme.font.mono};
  font-size: 22px;
  font-weight: 600;
  letter-spacing: -0.02em;
  font-variant-numeric: tabular-nums;
`;

const StatLabel = styled.div`
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.07em;
  text-transform: uppercase;
  color: ${({ theme }) => theme.color.textMuted};
  margin-bottom: ${({ theme }) => theme.space(2)};
`;

const HealthRow = styled(Link)`
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: ${({ theme }) => `${theme.space(2)} 0`};
  border-bottom: 1px solid ${({ theme }) => theme.color.border};

  &:last-of-type {
    border-bottom: none;
  }
  &:hover {
    color: ${({ theme }) => theme.color.accent};
  }
`;

const DefinitionList = styled.dl`
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: ${({ theme }) => theme.space(2)} ${({ theme }) => theme.space(5)};
  margin: 0;
  font-size: 13px;

  dt {
    color: ${({ theme }) => theme.color.textMuted};
    white-space: nowrap;
  }
  dd {
    margin: 0;
    font-family: ${({ theme }) => theme.font.mono};
    overflow-wrap: anywhere;
  }
`;

const HEALTH_ORDER: LiquidityHealth[] = [
  'balanced',
  'local-heavy',
  'remote-heavy',
  'depleted',
];

const HEALTH_COPY: Record<LiquidityHealth, { label: string; tone: 'success' | 'warning' | 'danger' | 'neutral' }> = {
  balanced: { label: 'Balanced', tone: 'success' },
  'local-heavy': { label: 'Outbound heavy', tone: 'neutral' },
  'remote-heavy': { label: 'Inbound heavy', tone: 'neutral' },
  depleted: { label: 'Low on one side', tone: 'danger' },
};

function Stat({ label, value, suffix }: { label: string; value: string | null; suffix?: string }) {
  return (
    <Card>
      <StatLabel>{label}</StatLabel>
      {value === null ? (
        <Skeleton height="26px" width="70%" />
      ) : (
        <StatValue>
          {value} {suffix && <Muted style={{ fontSize: 13 }}>{suffix}</Muted>}
        </StatValue>
      )}
    </Card>
  );
}

export const Dashboard = observer(function Dashboard() {
  const { node, channels, swaps, settings } = useStore();
  const summary = node.summary;
  const unit = settings.unit;

  const healthCounts = channels.allViewModels.reduce<Record<LiquidityHealth, number>>(
    (acc, vm) => {
      acc[vm.health] += 1;
      return acc;
    },
    { balanced: 0, 'local-heavy': 0, 'remote-heavy': 0, depleted: 0 },
  );

  const recentSwaps = swaps.swaps.slice(0, 4);

  return (
    <Stack gap={6}>
      <Row justify="space-between" wrap gap={3}>
        <PageTitle>Dashboard</PageTitle>
        <Muted style={{ fontSize: 12 }}>
          Updated {formatRelativeTime(summary?.updatedAt ?? '', node.lastFetchedAt)}
        </Muted>
      </Row>

      {node.error && (
        <Notice onRetry={() => void node.refresh()}>
          Could not refresh node state: {node.error}
        </Notice>
      )}

      <Grid>
        <Stat
          label="Total balance"
          value={summary ? formatAmount(node.totalBalanceSat, unit) : null}
          suffix={unitLabel(unit)}
        />
        <Stat
          label="Outbound liquidity"
          value={summary ? formatAmount(summary.balances.localSat, unit) : null}
          suffix={unitLabel(unit)}
        />
        <Stat
          label="Inbound liquidity"
          value={summary ? formatAmount(summary.balances.remoteSat, unit) : null}
          suffix={unitLabel(unit)}
        />
        <Stat
          label="On-chain"
          value={summary ? formatAmount(summary.balances.onchainConfirmedSat, unit) : null}
          suffix={unitLabel(unit)}
        />
      </Grid>

      <TwoColumn>
        <Card>
          <CardHeading>Channel liquidity</CardHeading>
          {summary ? (
            <Stack gap={4}>
              <LiquidityBar
                localSat={summary.balances.localSat}
                remoteSat={summary.balances.remoteSat}
                height={16}
                showLegend
              />
              <Row gap={5} wrap>
                <Muted>
                  {formatPercent(node.outboundRatio, 1)} of channel capacity is outbound
                </Muted>
                <Muted>
                  {summary.numActiveChannels} active · {summary.numInactiveChannels} inactive ·{' '}
                  {summary.numPendingChannels} pending
                </Muted>
              </Row>
              {summary.balances.pendingOpenLocalSat > 0 && (
                <Muted style={{ fontSize: 12 }}>
                  {formatAmount(summary.balances.pendingOpenLocalSat, unit)}{' '}
                  {unitLabel(unit)} is committed to a channel that has not confirmed yet
                  and is not spendable.
                </Muted>
              )}
            </Stack>
          ) : (
            <Skeleton height="16px" />
          )}
        </Card>

        <Card>
          <CardHeading>Channel health</CardHeading>
          <div>
            {HEALTH_ORDER.map((health) => (
              <HealthRow key={health} href="/channels">
                <Row gap={2}>
                  <Badge tone={HEALTH_COPY[health].tone}>{HEALTH_COPY[health].label}</Badge>
                </Row>
                <Mono>{healthCounts[health]}</Mono>
              </HealthRow>
            ))}
          </div>
        </Card>
      </TwoColumn>

      <TwoColumn>
        <Card>
          <CardHeading>Recent Loop activity</CardHeading>
          {recentSwaps.length === 0 ? (
            <Muted>No swaps yet.</Muted>
          ) : (
            <Stack gap={3}>
              {recentSwaps.map((swap) => (
                <Row key={swap.id} justify="space-between" gap={3}>
                  <Row gap={3}>
                    <SwapStateBadge state={swap.state} />
                    <Muted>{swap.kind === 'LOOP_OUT' ? 'Loop Out' : 'Loop In'}</Muted>
                  </Row>
                  <Mono>
                    {formatAmount(swap.amountSat, unit)} {unitLabel(unit)}
                  </Mono>
                </Row>
              ))}
            </Stack>
          )}
        </Card>

        <Card>
          <CardHeading>Node</CardHeading>
          {summary ? (
            <DefinitionList>
              <dt>Alias</dt>
              <dd>{summary.alias}</dd>
              <dt>Pubkey</dt>
              <dd>{summary.pubkey}</dd>
              <dt>Version</dt>
              <dd>{summary.version}</dd>
              <dt>Network</dt>
              <dd>{summary.network}</dd>
              <dt>Peers</dt>
              <dd>{summary.numPeers}</dd>
              <dt>Synced</dt>
              <dd>{summary.syncedToChain ? 'yes' : 'no'}</dd>
            </DefinitionList>
          ) : (
            <Stack gap={2}>
              <Skeleton />
              <Skeleton width="80%" />
              <Skeleton width="60%" />
            </Stack>
          )}
        </Card>
      </TwoColumn>
    </Stack>
  );
});
