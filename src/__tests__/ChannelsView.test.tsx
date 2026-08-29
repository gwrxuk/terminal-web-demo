import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { ChannelsView } from '@/components/ChannelsView';
import { makeChannel, makeStore, renderWithStore } from '@/test-utils';

const push = jest.fn();
jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: (...args: unknown[]) => push(...args) }),
  usePathname: () => '/channels',
}));

const CHANNELS = [
  makeChannel({
    channelPoint: 'a:0',
    remoteAlias: 'ACINQ',
    capacitySat: 5_000_000,
    localBalanceSat: 4_000_000,
    remoteBalanceSat: 995_000,
  }),
  makeChannel({
    channelPoint: 'b:0',
    remoteAlias: 'Kraken',
    capacitySat: 1_000_000,
    localBalanceSat: 100_000,
    remoteBalanceSat: 895_000,
  }),
  makeChannel({
    channelPoint: 'c:0',
    remoteAlias: 'Boltz',
    capacitySat: 2_000_000,
    active: false,
  }),
];

function renderView() {
  const { store } = makeStore({ channels: CHANNELS });
  return { ...renderWithStore(<ChannelsView />, store), store };
}

beforeEach(() => push.mockClear());

it('renders one row per channel, largest capacity first', () => {
  renderView();
  const rows = screen.getAllByTestId('channel-row');

  expect(rows).toHaveLength(3);
  expect(within(rows[0]!).getByText('ACINQ')).toBeInTheDocument();
});

it('marks an offline peer so it is obvious at a glance', () => {
  renderView();
  const boltz = screen
    .getAllByTestId('channel-row')
    .find((row) => within(row).queryByText('Boltz'));

  expect(within(boltz!).getByText('offline')).toBeInTheDocument();
});

it('filters as the operator types', async () => {
  const user = userEvent.setup();
  renderView();

  await user.type(screen.getByTestId('channel-filter'), 'kra');

  expect(screen.getAllByTestId('channel-row')).toHaveLength(1);
  expect(screen.getByText('Kraken')).toBeInTheDocument();
});

it('explains an empty result instead of showing a blank table', async () => {
  const user = userEvent.setup();
  renderView();

  await user.type(screen.getByTestId('channel-filter'), 'nosuchpeer');

  expect(screen.queryAllByTestId('channel-row')).toHaveLength(0);
  expect(screen.getByText(/No channels match/)).toBeInTheDocument();
});

it('reverses the order when the active sort column is clicked', async () => {
  const user = userEvent.setup();
  renderView();

  await user.click(screen.getByTestId('sort-capacity'));

  const rows = screen.getAllByTestId('channel-row');
  expect(within(rows[0]!).getByText('Kraken')).toBeInTheDocument();
});

it('exposes sort direction to assistive tech', async () => {
  const user = userEvent.setup();
  renderView();

  expect(screen.getByRole('columnheader', { name: /capacity/i })).toHaveAttribute(
    'aria-sort',
    'descending',
  );
  await user.click(screen.getByTestId('sort-capacity'));
  expect(screen.getByRole('columnheader', { name: /capacity/i })).toHaveAttribute(
    'aria-sort',
    'ascending',
  );
});

it('hides inactive channels when asked', async () => {
  const user = userEvent.setup();
  renderView();

  await user.click(screen.getByTestId('hide-inactive'));

  expect(screen.getAllByTestId('channel-row')).toHaveLength(2);
  expect(screen.queryByText('Boltz')).not.toBeInTheDocument();
});

it('opens and closes the detail panel from a row', async () => {
  const user = userEvent.setup();
  renderView();

  await user.click(screen.getAllByTestId('channel-row')[0]!);
  const detail = screen.getByTestId('channel-detail');
  expect(within(detail).getByText(/Spendable outbound/)).toBeInTheDocument();

  await user.click(within(detail).getByRole('button', { name: /close/i }));
  expect(screen.queryByTestId('channel-detail')).not.toBeInTheDocument();
});

it('reformats every amount when units change, without refetching', async () => {
  const user = userEvent.setup();
  const { store } = renderView();
  const before = store.channels.allViewModels[0]!;

  expect(screen.getByText('5,000,000')).toBeInTheDocument();
  await user.click(screen.getByTestId('hide-inactive')); // unrelated interaction
  act(() => store.settings.setUnit('btc'));

  expect(await screen.findByText('0.05000000')).toBeInTheDocument();
  // The channel data never changed, so its view model is the same object.
  expect(store.channels.allViewModels[0]).toBe(before);
});

it('sends a depleted channel to the Loop wizard pre-scoped', async () => {
  const user = userEvent.setup();
  const { store } = renderView();

  await user.click(screen.getAllByTestId('channel-row')[0]!);
  await user.click(screen.getByTestId('loop-out-channel'));

  expect(store.swaps.kind).toBe('LOOP_OUT');
  expect(store.swaps.selectedChannelPoints).toEqual(['a:0']);
  expect(push).toHaveBeenCalledWith('/swaps');
});

it('disables Loop Out on an offline channel and says why', async () => {
  const user = userEvent.setup();
  renderView();

  const boltz = screen
    .getAllByTestId('channel-row')
    .find((row) => within(row).queryByText('Boltz'));
  await user.click(boltz!);

  expect(screen.getByTestId('loop-out-channel')).toBeDisabled();
  expect(screen.getByText(/peer is offline/)).toBeInTheDocument();
});
