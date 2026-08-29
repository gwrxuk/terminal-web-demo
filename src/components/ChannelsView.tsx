'use client';

import styled from '@emotion/styled';
import { observer } from 'mobx-react-lite';

import { formatAmount, formatCompact, formatPercent, unitLabel } from '@/lib/format';
import type { SortKey } from '@/store/ChannelStore';
import { useStore } from '@/store/StoreProvider';
import type { ChannelViewModel } from '@/viewmodels/ChannelViewModel';
import { ChannelDetail } from './ChannelDetail';
import { LiquidityBar } from './ui/LiquidityBar';
import { Notice } from './ui/Notice';
import {
  Badge,
  Card,
  Empty,
  Input,
  Mono,
  Muted,
  PageTitle,
  Row,
  Skeleton,
  SortButton,
  Stack,
  Table,
  TableScroll,
} from './ui/primitives';

const Toolbar = styled(Row)`
  flex-wrap: wrap;
  gap: ${({ theme }) => theme.space(3)};
`;

const SearchBox = styled(Input)`
  max-width: 320px;
  font-family: ${({ theme }) => theme.font.sans};
`;

const Checkbox = styled.label`
  display: inline-flex;
  align-items: center;
  gap: ${({ theme }) => theme.space(2)};
  font-size: 13px;
  color: ${({ theme }) => theme.color.textMuted};
  cursor: pointer;

  input {
    accent-color: ${({ theme }) => theme.color.accent};
  }
`;

const Clickable = styled.tr<{ selected: boolean }>`
  cursor: pointer;
  background: ${({ theme, selected }) => (selected ? theme.color.surfaceRaised : 'transparent')};

  &:hover {
    background: ${({ theme }) => theme.color.surfaceRaised};
  }
`;

const BarCell = styled.td`
  min-width: 160px;
`;

const COLUMNS: Array<{ key: SortKey; label: string; numeric?: boolean }> = [
  { key: 'alias', label: 'Peer' },
  { key: 'capacity', label: 'Capacity', numeric: true },
  { key: 'local', label: 'Outbound', numeric: true },
  { key: 'remote', label: 'Inbound', numeric: true },
  { key: 'ratio', label: 'Balance' },
  { key: 'uptime', label: 'Uptime', numeric: true },
];

function SortArrow({ active, direction }: { active: boolean; direction: 'asc' | 'desc' }) {
  if (!active) return <span aria-hidden="true" style={{ opacity: 0.25 }}>↕</span>;
  return <span aria-hidden="true">{direction === 'asc' ? '↑' : '↓'}</span>;
}

const ChannelRow = observer(function ChannelRow({
  vm,
  selected,
  unit,
  onSelect,
}: {
  vm: ChannelViewModel;
  selected: boolean;
  unit: 'sat' | 'btc';
  onSelect: () => void;
}) {
  return (
    <Clickable
      selected={selected}
      onClick={onSelect}
      tabIndex={0}
      role="button"
      aria-expanded={selected}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onSelect();
        }
      }}
      data-testid="channel-row"
    >
      <td>
        <Row gap={2}>
          <span>{vm.channel.remoteAlias}</span>
          {!vm.channel.active && <Badge tone="danger">offline</Badge>}
          {vm.channel.isPrivate && <Badge>private</Badge>}
        </Row>
        <Muted style={{ fontSize: 11, fontFamily: 'inherit' }}>{vm.shortPeer}</Muted>
      </td>
      <td className="numeric">{formatAmount(vm.channel.capacitySat, unit)}</td>
      <td className="numeric">{formatAmount(vm.channel.localBalanceSat, unit)}</td>
      <td className="numeric">{formatAmount(vm.channel.remoteBalanceSat, unit)}</td>
      <BarCell>
        <LiquidityBar
          localSat={vm.channel.localBalanceSat}
          remoteSat={vm.channel.remoteBalanceSat}
          height={6}
          label={`${vm.channel.remoteAlias}: ${vm.ratioLabel} outbound`}
        />
        <Muted style={{ fontSize: 11 }}>{vm.healthLabel}</Muted>
      </BarCell>
      <td className="numeric">{formatPercent(vm.channel.uptimeRatio, 1)}</td>
    </Clickable>
  );
});

export const ChannelsView = observer(function ChannelsView() {
  const { channels, settings } = useStore();
  const rows = channels.visibleChannels;
  const totals = channels.totals;

  return (
    <Stack gap={5}>
      <Row justify="space-between" wrap gap={3}>
        <PageTitle>Channels</PageTitle>
        <Muted style={{ fontSize: 12 }}>
          {rows.length} shown · {formatCompact(totals.capacitySat)} sats capacity
          {channels.fromCache && ' · showing cached data'}
        </Muted>
      </Row>

      <Toolbar justify="space-between">
        <SearchBox
          type="search"
          placeholder="Filter by alias, pubkey, or channel point"
          value={channels.query}
          onChange={(event) => channels.setQuery(event.target.value)}
          aria-label="Filter channels"
          data-testid="channel-filter"
        />
        <Checkbox>
          <input
            type="checkbox"
            checked={settings.hideInactive}
            onChange={(event) => settings.setHideInactive(event.target.checked)}
            data-testid="hide-inactive"
          />
          Hide inactive ({channels.inactiveCount})
        </Checkbox>
      </Toolbar>

      {channels.error && (
        <Notice onRetry={() => void channels.refresh()}>
          Could not list channels: {channels.error}
        </Notice>
      )}

      <Card style={{ padding: 0 }}>
        <TableScroll style={{ margin: 0, padding: 0 }}>
          <Table>
            <thead>
              <tr>
                {COLUMNS.map((column) => {
                  const active = channels.sortKey === column.key;
                  return (
                    <th
                      key={column.key}
                      className={column.numeric ? 'numeric' : undefined}
                      aria-sort={
                        active
                          ? channels.sortDirection === 'asc'
                            ? 'ascending'
                            : 'descending'
                          : 'none'
                      }
                    >
                      <SortButton
                        active={active}
                        onClick={() => channels.sortBy(column.key)}
                        data-testid={`sort-${column.key}`}
                      >
                        {column.label}
                        <SortArrow active={active} direction={channels.sortDirection} />
                      </SortButton>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && channels.loading && (
                <tr>
                  <td colSpan={COLUMNS.length}>
                    <Stack gap={3} style={{ padding: 16 }}>
                      <Skeleton />
                      <Skeleton width="90%" />
                      <Skeleton width="80%" />
                    </Stack>
                  </td>
                </tr>
              )}
              {rows.length === 0 && !channels.loading && (
                <tr>
                  <td colSpan={COLUMNS.length}>
                    <Empty>
                      {channels.query
                        ? `No channels match “${channels.query}”.`
                        : 'No channels open yet.'}
                    </Empty>
                  </td>
                </tr>
              )}
              {rows.map((vm) => (
                <ChannelRow
                  key={vm.id}
                  vm={vm}
                  unit={settings.unit}
                  selected={channels.selectedChannelPoint === vm.id}
                  onSelect={() =>
                    channels.select(channels.selectedChannelPoint === vm.id ? null : vm.id)
                  }
                />
              ))}
            </tbody>
            {rows.length > 0 && (
              <tfoot>
                <tr>
                  <th scope="row">Total</th>
                  <td className="numeric">
                    <Mono>{formatAmount(totals.capacitySat, settings.unit)}</Mono>
                  </td>
                  <td className="numeric">
                    <Mono>{formatAmount(totals.localSat, settings.unit)}</Mono>
                  </td>
                  <td className="numeric">
                    <Mono>{formatAmount(totals.remoteSat, settings.unit)}</Mono>
                  </td>
                  <td colSpan={2}>
                    <Muted style={{ fontSize: 11 }}>{unitLabel(settings.unit)}</Muted>
                  </td>
                </tr>
              </tfoot>
            )}
          </Table>
        </TableScroll>
      </Card>

      {channels.selected && (
        <ChannelDetail vm={channels.selected} onClose={() => channels.select(null)} />
      )}
    </Stack>
  );
});
