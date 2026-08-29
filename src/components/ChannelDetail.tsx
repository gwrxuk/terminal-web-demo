'use client';

import styled from '@emotion/styled';
import { observer } from 'mobx-react-lite';
import { useRouter } from 'next/navigation';

import { formatAmount, formatPercent, unitLabel } from '@/lib/format';
import { useStore } from '@/store/StoreProvider';
import type { ChannelViewModel } from '@/viewmodels/ChannelViewModel';
import { LiquidityBar } from './ui/LiquidityBar';
import {
  Badge,
  Button,
  Card,
  CardHeading,
  HelpText,
  Mono,
  Muted,
  Row,
  Stack,
} from './ui/primitives';

const Grid = styled.dl`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
  gap: ${({ theme }) => theme.space(4)};
  margin: 0;

  dt {
    font-size: 11px;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: ${({ theme }) => theme.color.textMuted};
    margin-bottom: 2px;
  }
  dd {
    margin: 0;
    font-family: ${({ theme }) => theme.font.mono};
    overflow-wrap: anywhere;
  }
`;

/**
 * Detail for the selected channel, including the two Loop actions that apply
 * to it. Each action is disabled with a reason rather than hidden: an operator
 * looking for "why can't I rebalance this" should find the answer on the row,
 * not have to infer it from an absent button.
 */
export const ChannelDetail = observer(function ChannelDetail({
  vm,
  onClose,
}: {
  vm: ChannelViewModel;
  onClose: () => void;
}) {
  const { settings, swaps } = useStore();
  const router = useRouter();
  const unit = settings.unit;
  const { channel } = vm;

  const startSwap = (kind: 'LOOP_OUT' | 'LOOP_IN') => {
    swaps.reset();
    swaps.setKind(kind);
    if (!swaps.selectedChannelPoints.includes(channel.channelPoint)) {
      swaps.toggleChannel(channel.channelPoint);
    }
    router.push('/swaps');
  };

  return (
    <Card data-testid="channel-detail">
      <Row justify="space-between" gap={3} style={{ marginBottom: 20 }}>
        <Row gap={3}>
          <CardHeading style={{ margin: 0 }}>{channel.remoteAlias}</CardHeading>
          <Badge tone={channel.active ? 'success' : 'danger'}>
            {channel.active ? 'active' : 'offline'}
          </Badge>
          <Badge tone={vm.health === 'depleted' ? 'danger' : 'neutral'}>
            {vm.healthLabel}
          </Badge>
        </Row>
        <Button variant="ghost" onClick={onClose} aria-label="Close channel detail">
          Close
        </Button>
      </Row>

      <Stack gap={5}>
        <div>
          <LiquidityBar
            localSat={channel.localBalanceSat}
            remoteSat={channel.remoteBalanceSat}
            height={14}
            showLegend
          />
        </div>

        <Grid>
          <div>
            <dt>Capacity</dt>
            <dd>
              {formatAmount(channel.capacitySat, unit)} <Muted>{unitLabel(unit)}</Muted>
            </dd>
          </div>
          <div>
            <dt>Spendable outbound</dt>
            <dd>
              {formatAmount(vm.sendableSat, unit)} <Muted>{unitLabel(unit)}</Muted>
            </dd>
          </div>
          <div>
            <dt>Channel reserve</dt>
            <dd>
              {formatAmount(channel.localChanReserveSat, unit)} <Muted>{unitLabel(unit)}</Muted>
            </dd>
          </div>
          <div>
            <dt>Uptime</dt>
            <dd>{formatPercent(channel.uptimeRatio, 2)}</dd>
          </div>
          <div>
            <dt>Forwarding fee</dt>
            <dd>
              {channel.feeRatePpm} ppm + {channel.baseFeeMsat} msat
            </dd>
          </div>
          <div>
            <dt>Updates</dt>
            <dd>{channel.numUpdates.toLocaleString('en-US')}</dd>
          </div>
          <div>
            <dt>Sent</dt>
            <dd>{formatAmount(channel.totalSatoshisSent, unit)}</dd>
          </div>
          <div>
            <dt>Received</dt>
            <dd>{formatAmount(channel.totalSatoshisReceived, unit)}</dd>
          </div>
        </Grid>

        <div>
          <dt style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
            <Muted>Channel point</Muted>
          </dt>
          <Mono style={{ fontSize: 12 }}>{channel.channelPoint}</Mono>
        </div>

        <Row gap={3} wrap>
          <Button
            onClick={() => startSwap('LOOP_OUT')}
            disabled={!vm.canLoopOut}
            data-testid="loop-out-channel"
          >
            Loop Out
          </Button>
          <Button
            variant="ghost"
            onClick={() => startSwap('LOOP_IN')}
            disabled={!vm.canLoopIn}
            data-testid="loop-in-channel"
          >
            Loop In
          </Button>
          {!vm.canLoopOut && (
            <HelpText>
              {channel.active
                ? 'Loop Out needs at least 250,000 sats of spendable outbound in this channel.'
                : 'The peer is offline, so no swap can be routed through this channel.'}
            </HelpText>
          )}
        </Row>
      </Stack>
    </Card>
  );
});
