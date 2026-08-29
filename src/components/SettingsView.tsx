'use client';

import styled from '@emotion/styled';
import { observer } from 'mobx-react-lite';
import { useState } from 'react';

import { __resetDb, saveChannelSnapshot } from '@/lib/db';
import { unitLabel } from '@/lib/format';
import { useStore } from '@/store/StoreProvider';
import { Notice } from './ui/Notice';
import {
  Badge,
  Button,
  Card,
  CardHeading,
  FieldLabel,
  HelpText,
  Input,
  Muted,
  PageTitle,
  Row,
  Stack,
} from './ui/primitives';

const Columns = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
  gap: ${({ theme }) => theme.space(5)};
  align-items: start;
`;

const Segmented = styled.div`
  display: inline-flex;
  padding: 2px;
  gap: 2px;
  border: 1px solid ${({ theme }) => theme.color.border};
  border-radius: ${({ theme }) => theme.radius.md};
`;

const SegmentedOption = styled.button<{ selected: boolean }>`
  all: unset;
  cursor: pointer;
  padding: ${({ theme }) => `${theme.space(1.5)} ${theme.space(4)}`};
  border-radius: ${({ theme }) => theme.radius.sm};
  font-size: 13px;
  font-weight: 600;
  color: ${({ theme, selected }) => (selected ? theme.color.text : theme.color.textMuted)};
  background: ${({ theme, selected }) => (selected ? theme.color.surfaceRaised : 'transparent')};
`;

export const SettingsView = observer(function SettingsView() {
  const store = useStore();
  const { settings, channels } = store;
  const [connectError, setConnectError] = useState<string | null>(null);
  const [cleared, setCleared] = useState(false);

  const connecting = store.connectionStatus === 'connecting';

  const onConnect = async () => {
    setConnectError(null);
    try {
      await store.connect();
    } catch (error) {
      setConnectError(error instanceof Error ? error.message : 'Could not connect');
    }
  };

  const onClearCache = async () => {
    await saveChannelSnapshot([]);
    __resetDb();
    setCleared(true);
  };

  return (
    <Stack gap={5}>
      <PageTitle>Settings</PageTitle>

      <Columns>
        <Card>
          <CardHeading>Display</CardHeading>
          <Stack gap={5}>
            <div>
              <FieldLabel as="span">Units</FieldLabel>
              <Segmented role="group" aria-label="Display units">
                {(['sat', 'btc'] as const).map((unit) => (
                  <SegmentedOption
                    key={unit}
                    selected={settings.unit === unit}
                    aria-pressed={settings.unit === unit}
                    onClick={() => settings.setUnit(unit)}
                    data-testid={`unit-${unit}`}
                  >
                    {unitLabel(unit)}
                  </SegmentedOption>
                ))}
              </Segmented>
              <HelpText>
                Stored in IndexedDB and applied everywhere amounts are shown.
              </HelpText>
            </div>

            <div>
              <FieldLabel as="span">Channel list</FieldLabel>
              <Row gap={2}>
                <input
                  id="hide-inactive-setting"
                  type="checkbox"
                  checked={settings.hideInactive}
                  onChange={(event) => settings.setHideInactive(event.target.checked)}
                />
                <label htmlFor="hide-inactive-setting">
                  Hide inactive channels ({channels.inactiveCount})
                </label>
              </Row>
            </div>
          </Stack>
        </Card>

        <Card>
          <CardHeading>Node connection</CardHeading>
          <Stack gap={4}>
            <Row gap={3}>
              <Muted>Status</Muted>
              <Badge
                tone={
                  store.connectionStatus === 'connected'
                    ? 'success'
                    : store.connectionStatus === 'error'
                      ? 'danger'
                      : 'neutral'
                }
              >
                {store.connectionStatus}
              </Badge>
            </Row>

            <div>
              <FieldLabel htmlFor="pairing-phrase">LNC pairing phrase</FieldLabel>
              <Input
                id="pairing-phrase"
                value={settings.pairingPhrase}
                placeholder="ten word phrase from litd"
                onChange={(event) => settings.setPairingPhrase(event.target.value)}
                data-testid="pairing-phrase"
              />
              <HelpText>
                A phrase is single-use: litd exchanges it for a long-lived key during the
                first handshake.
              </HelpText>
            </div>

            <div>
              <FieldLabel htmlFor="mailbox-host">Mailbox server</FieldLabel>
              <Input
                id="mailbox-host"
                value={settings.mailboxHost}
                onChange={(event) => settings.setMailboxHost(event.target.value)}
              />
            </div>

            {connectError && <Notice>{connectError}</Notice>}

            <Row gap={3}>
              <Button
                onClick={() => void onConnect()}
                disabled={connecting}
                data-testid="connect-node"
              >
                {connecting ? 'Connecting…' : 'Connect'}
              </Button>
              <Button
                variant="ghost"
                onClick={store.disconnect}
                disabled={store.connectionStatus === 'idle'}
              >
                Disconnect
              </Button>
            </Row>

            <HelpText>
              This demo talks to a mock node over the app&apos;s own REST routes. Pointing
              it at real hardware means implementing <code>LightningTransport</code> over{' '}
              <code>@lightninglabs/lnc-web</code> — no store or component changes.
            </HelpText>
          </Stack>
        </Card>

        <Card>
          <CardHeading>Local data</CardHeading>
          <Stack gap={4}>
            <Muted>
              Preferences and the last channel snapshot are cached in IndexedDB so the app
              paints instantly on reload. Nothing is sent anywhere.
            </Muted>
            {cleared && <Notice tone="info">Cached channel data cleared.</Notice>}
            <Row>
              <Button
                variant="danger"
                onClick={() => void onClearCache()}
                data-testid="clear-cache"
              >
                Clear cached channel data
              </Button>
            </Row>
          </Stack>
        </Card>
      </Columns>
    </Stack>
  );
});
