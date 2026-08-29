'use client';

import styled from '@emotion/styled';
import { observer } from 'mobx-react-lite';
import { useEffect } from 'react';

import {
  formatAmount,
  formatPercent,
  formatRelativeTime,
  truncateHex,
  unitLabel,
} from '@/lib/format';
import type { SwapKind } from '@/lib/types';
import { useStore } from '@/store/StoreProvider';
import { Notice } from './ui/Notice';
import { useNow } from './useNow';
import { SwapStateBadge } from './SwapStateBadge';
import {
  Badge,
  Button,
  Card,
  CardHeading,
  Empty,
  FieldLabel,
  HelpText,
  Input,
  Mono,
  Muted,
  PageTitle,
  Row,
  Stack,
  Table,
  TableScroll,
} from './ui/primitives';

const Columns = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 420px) minmax(0, 1fr);
  gap: ${({ theme }) => theme.space(5)};
  align-items: start;

  @media (max-width: 1000px) {
    grid-template-columns: minmax(0, 1fr);
  }
`;

const KindToggle = styled.div`
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 2px;
  padding: 2px;
  background: ${({ theme }) => theme.color.bg};
  border: 1px solid ${({ theme }) => theme.color.border};
  border-radius: ${({ theme }) => theme.radius.md};
`;

const KindOption = styled.button<{ selected: boolean }>`
  all: unset;
  cursor: pointer;
  text-align: center;
  padding: ${({ theme }) => theme.space(2)};
  border-radius: ${({ theme }) => theme.radius.sm};
  font-weight: 600;
  font-size: 13px;
  color: ${({ theme, selected }) => (selected ? theme.color.text : theme.color.textMuted)};
  background: ${({ theme, selected }) => (selected ? theme.color.surfaceRaised : 'transparent')};
`;

const FeeRow = styled.div`
  display: flex;
  justify-content: space-between;
  padding: ${({ theme }) => `${theme.space(2)} 0`};
  border-bottom: 1px solid ${({ theme }) => theme.color.border};
  font-size: 13px;

  &:last-of-type {
    border-bottom: none;
    font-weight: 650;
  }
`;

const Chip = styled.button`
  all: unset;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 11px;
  font-family: ${({ theme }) => theme.font.mono};
  border: 1px solid ${({ theme }) => theme.color.border};
  color: ${({ theme }) => theme.color.textMuted};

  &:hover {
    color: ${({ theme }) => theme.color.danger};
    border-color: ${({ theme }) => theme.color.danger}66;
  }
`;

const KIND_COPY: Record<SwapKind, { title: string; blurb: string }> = {
  LOOP_OUT: {
    title: 'Loop Out',
    blurb:
      'Move outbound liquidity on-chain. Use it when channels are full on your side and you can no longer receive.',
  },
  LOOP_IN: {
    title: 'Loop In',
    blurb:
      'Refill outbound liquidity from on-chain funds. Use it when channels are drained and you can no longer send.',
  },
};

const SwapWizard = observer(function SwapWizard() {
  const { swaps, settings, channels } = useStore();
  const unit = settings.unit;
  const quote = swaps.quote;

  return (
    <Card>
      <CardHeading>New swap</CardHeading>
      <Stack gap={5}>
        <KindToggle role="group" aria-label="Swap direction">
          {(['LOOP_OUT', 'LOOP_IN'] as const).map((kind) => (
            <KindOption
              key={kind}
              selected={swaps.kind === kind}
              onClick={() => swaps.setKind(kind)}
              aria-pressed={swaps.kind === kind}
              data-testid={`kind-${kind}`}
            >
              {KIND_COPY[kind].title}
            </KindOption>
          ))}
        </KindToggle>
        <Muted style={{ fontSize: 12 }}>{KIND_COPY[swaps.kind].blurb}</Muted>

        <div>
          <FieldLabel htmlFor="swap-amount">Amount (sats)</FieldLabel>
          <Input
            id="swap-amount"
            inputMode="numeric"
            value={swaps.amountInput}
            onChange={(event) => swaps.setAmountInput(event.target.value)}
            aria-invalid={swaps.amountError !== null}
            aria-describedby="swap-amount-help"
            data-testid="swap-amount"
          />
          <HelpText id="swap-amount-help" tone={swaps.amountError ? 'danger' : 'muted'}>
            {swaps.amountError ?? '250,000 – 5,000,000 sats'}
          </HelpText>
        </div>

        {swaps.selectedChannelPoints.length > 0 && (
          <div>
            <FieldLabel as="span">Scoped to channels</FieldLabel>
            <Row gap={2} wrap>
              {swaps.selectedChannelPoints.map((point) => {
                const vm = channels.allViewModels.find((c) => c.id === point);
                return (
                  <Chip
                    key={point}
                    onClick={() => swaps.toggleChannel(point)}
                    aria-label={`Remove ${vm?.channel.remoteAlias ?? point} from this swap`}
                  >
                    {vm?.channel.remoteAlias ?? truncateHex(point, 8, 6)} ✕
                  </Chip>
                );
              })}
            </Row>
          </div>
        )}

        {swaps.quoteError && (
          <Notice onRetry={() => void swaps.requestQuote()}>{swaps.quoteError}</Notice>
        )}

        {swaps.step === 'configure' && (
          <Button
            onClick={() => void swaps.requestQuote()}
            disabled={!swaps.canQuote}
            data-testid="get-quote"
          >
            {swaps.quoting ? 'Getting quote…' : 'Get quote'}
          </Button>
        )}

        {quote && swaps.step !== 'configure' && (
          <Stack gap={4} data-testid="quote-review">
            <div>
              <FeeRow>
                <Muted>Swap amount</Muted>
                <Mono>
                  {formatAmount(quote.amountSat, unit)} {unitLabel(unit)}
                </Mono>
              </FeeRow>
              <FeeRow>
                <Muted>Swap fee</Muted>
                <Mono>{formatAmount(quote.swapFeeSat, unit)}</Mono>
              </FeeRow>
              {quote.routingFeeSat > 0 && (
                <FeeRow>
                  <Muted>Off-chain routing</Muted>
                  <Mono>{formatAmount(quote.routingFeeSat, unit)}</Mono>
                </FeeRow>
              )}
              <FeeRow>
                <Muted>On-chain fee</Muted>
                <Mono>{formatAmount(quote.onchainFeeSat, unit)}</Mono>
              </FeeRow>
              <FeeRow>
                <span>Total fees</span>
                <Mono data-testid="quote-total-fee">
                  {formatAmount(quote.totalFeeSat, unit)} {unitLabel(unit)}
                </Mono>
              </FeeRow>
            </div>

            {swaps.feePercent !== null && swaps.feePercent > 0.01 && (
              <Notice tone="warning">
                Fees are {formatPercent(swaps.feePercent, 2)} of the swap amount. Larger
                swaps amortise the fixed on-chain cost better.
              </Notice>
            )}

            {swaps.submitError && <Notice>{swaps.submitError}</Notice>}

            {swaps.step === 'done' && swaps.lastSubmitted ? (
              <Stack gap={3}>
                <Row gap={3}>
                  <SwapStateBadge
                    state={
                      swaps.swaps.find((s) => s.id === swaps.lastSubmitted?.id)?.state ??
                      swaps.lastSubmitted.state
                    }
                  />
                  <Muted>Swap {swaps.lastSubmitted.id} started.</Muted>
                </Row>
                <Button variant="ghost" onClick={swaps.reset} data-testid="new-swap">
                  Start another swap
                </Button>
              </Stack>
            ) : (
              <Row gap={3}>
                <Button
                  onClick={() => void swaps.submit()}
                  disabled={swaps.submitting}
                  data-testid="confirm-swap"
                >
                  {swaps.submitting ? 'Starting…' : `Confirm ${KIND_COPY[quote.kind].title}`}
                </Button>
                <Button
                  variant="ghost"
                  onClick={swaps.backToConfigure}
                  disabled={swaps.submitting}
                >
                  Back
                </Button>
              </Row>
            )}
          </Stack>
        )}
      </Stack>
    </Card>
  );
});

const SwapHistory = observer(function SwapHistory() {
  const { swaps, settings } = useStore();
  const now = useNow();

  return (
    <Card style={{ padding: 0 }}>
      <Row justify="space-between" style={{ padding: '20px 20px 12px' }}>
        <CardHeading style={{ margin: 0 }}>Swap history</CardHeading>
        {swaps.hasPending && <Badge tone="warning">{swaps.pendingSwaps.length} in flight</Badge>}
      </Row>
      <TableScroll style={{ margin: 0, padding: 0 }}>
        <Table>
          <thead>
            <tr>
              <th>Type</th>
              <th className="numeric">Amount</th>
              <th className="numeric">Fees</th>
              <th>State</th>
              <th>Started</th>
            </tr>
          </thead>
          <tbody>
            {swaps.swaps.length === 0 && (
              <tr>
                <td colSpan={5}>
                  <Empty>No swaps yet.</Empty>
                </td>
              </tr>
            )}
            {swaps.swaps.map((swap) => (
              <tr key={swap.id} data-testid="swap-row">
                <td>{swap.kind === 'LOOP_OUT' ? 'Loop Out' : 'Loop In'}</td>
                <td className="numeric">{formatAmount(swap.amountSat, settings.unit)}</td>
                <td className="numeric">{formatAmount(swap.totalFeeSat, settings.unit)}</td>
                <td>
                  <SwapStateBadge state={swap.state} />
                  {swap.failureReason && (
                    <Muted style={{ display: 'block', fontSize: 11 }}>
                      {swap.failureReason}
                    </Muted>
                  )}
                </td>
                <td>
                  <Muted style={{ fontSize: 12 }}>
                    {formatRelativeTime(swap.createdAt, now)}
                  </Muted>
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      </TableScroll>
    </Card>
  );
});

export const SwapsView = observer(function SwapsView() {
  const { swaps } = useStore();

  useEffect(() => {
    void swaps.refreshSwaps();
  }, [swaps]);

  return (
    <Stack gap={5}>
      <PageTitle>Loop</PageTitle>
      <Columns>
        <SwapWizard />
        <SwapHistory />
      </Columns>
    </Stack>
  );
});
