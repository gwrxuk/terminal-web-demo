'use client';

import styled from '@emotion/styled';
import { observer } from 'mobx-react-lite';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';

import { truncateHex, unitLabel } from '@/lib/format';
import { useStore } from '@/store/StoreProvider';
import { Badge, Mono, Row } from './ui/primitives';

const NAV = [
  { href: '/', label: 'Dashboard' },
  { href: '/channels', label: 'Channels' },
  { href: '/swaps', label: 'Loop' },
  { href: '/settings', label: 'Settings' },
] as const;

const Layout = styled.div`
  display: grid;
  grid-template-columns: 216px minmax(0, 1fr);
  min-height: 100vh;

  @media (max-width: 860px) {
    grid-template-columns: minmax(0, 1fr);
  }
`;

const Sidebar = styled.nav`
  border-right: 1px solid ${({ theme }) => theme.color.border};
  padding: ${({ theme }) => theme.space(6)} ${({ theme }) => theme.space(4)};
  background: ${({ theme }) => theme.color.surface};

  @media (max-width: 860px) {
    border-right: none;
    border-bottom: 1px solid ${({ theme }) => theme.color.border};
    padding: ${({ theme }) => theme.space(4)};
  }
`;

const Brand = styled.div`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.space(2)};
  margin-bottom: ${({ theme }) => theme.space(7)};
  font-weight: 700;
  letter-spacing: -0.01em;

  @media (max-width: 860px) {
    margin-bottom: ${({ theme }) => theme.space(4)};
  }
`;

const NavList = styled.ul`
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;

  @media (max-width: 860px) {
    flex-direction: row;
    overflow-x: auto;
  }
`;

const NavLink = styled(Link)<{ 'data-active': string }>`
  display: block;
  padding: ${({ theme }) => `${theme.space(2)} ${theme.space(3)}`};
  border-radius: ${({ theme }) => theme.radius.md};
  font-weight: 550;
  white-space: nowrap;
  color: ${({ theme, ...props }) =>
    props['data-active'] === 'true' ? theme.color.text : theme.color.textMuted};
  background: ${({ theme, ...props }) =>
    props['data-active'] === 'true' ? theme.color.accentSoft : 'transparent'};

  &:hover {
    color: ${({ theme }) => theme.color.text};
    background: ${({ theme }) => theme.color.surfaceRaised};
  }
`;

const Main = styled.main`
  display: flex;
  flex-direction: column;
  min-width: 0;
`;

const Header = styled.header`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => theme.space(4)};
  padding: ${({ theme }) => `${theme.space(4)} ${theme.space(7)}`};
  border-bottom: 1px solid ${({ theme }) => theme.color.border};
  flex-wrap: wrap;

  @media (max-width: 860px) {
    padding: ${({ theme }) => theme.space(4)};
  }
`;

const Content = styled.div`
  padding: ${({ theme }) => theme.space(7)};
  max-width: 1240px;
  width: 100%;

  @media (max-width: 860px) {
    padding: ${({ theme }) => theme.space(4)};
  }
`;

const UnitToggle = styled.button`
  all: unset;
  cursor: pointer;
  padding: 2px 10px;
  border-radius: 999px;
  border: 1px solid ${({ theme }) => theme.color.border};
  font-size: 11px;
  font-weight: 600;
  color: ${({ theme }) => theme.color.textMuted};

  &:hover {
    color: ${({ theme }) => theme.color.text};
    border-color: ${({ theme }) => theme.color.borderStrong};
  }
`;

const STATUS_TONE = {
  connected: 'success',
  connecting: 'warning',
  error: 'danger',
  idle: 'neutral',
} as const;

const STATUS_LABEL = {
  connected: 'Connected',
  connecting: 'Connecting…',
  error: 'Connection failed',
  idle: 'Demo node',
} as const;

export const AppShell = observer(function AppShell({ children }: { children: ReactNode }) {
  const store = useStore();
  const pathname = usePathname();
  const summary = store.node.summary;
  const status = store.connectionStatus;

  return (
    <Layout>
      <Sidebar aria-label="Main">
        <Brand>
          <span aria-hidden="true">⚡</span> Terminal
        </Brand>
        <NavList>
          {NAV.map((item) => {
            const active = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
            return (
              <li key={item.href}>
                <NavLink
                  href={item.href}
                  data-active={String(active)}
                  aria-current={active ? 'page' : undefined}
                >
                  {item.label}
                </NavLink>
              </li>
            );
          })}
        </NavList>
      </Sidebar>

      <Main>
        <Header>
          <Row gap={3} wrap>
            <strong>{summary?.alias ?? 'node'}</strong>
            <Mono style={{ fontSize: 12, opacity: 0.6 }}>
              {truncateHex(summary?.pubkey ?? '', 10, 6)}
            </Mono>
            <Badge tone={STATUS_TONE[status]} data-testid="connection-status">
              {STATUS_LABEL[status]}
            </Badge>
          </Row>
          <Row gap={4}>
            <Mono style={{ fontSize: 12, opacity: 0.6 }} data-testid="block-height">
              block {summary?.blockHeight.toLocaleString('en-US') ?? '—'}
            </Mono>
            <UnitToggle
              onClick={store.settings.toggleUnit}
              aria-label={`Switch units, currently ${unitLabel(store.settings.unit)}`}
              data-testid="unit-toggle"
            >
              {unitLabel(store.settings.unit)}
            </UnitToggle>
          </Row>
        </Header>
        <Content>{children}</Content>
      </Main>
    </Layout>
  );
});
