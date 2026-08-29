import { autorun } from 'mobx';

import { ChannelStore } from '@/store/ChannelStore';
import { SettingsStore } from '@/store/SettingsStore';
import { FakeTransport, makeChannel, makeSummary } from '@/test-utils';

const CHANNELS = [
  makeChannel({
    channelPoint: 'a:0',
    remoteAlias: 'ACINQ',
    capacitySat: 5_000_000,
    localBalanceSat: 4_000_000,
    remoteBalanceSat: 1_000_000,
    uptimeRatio: 0.99,
  }),
  makeChannel({
    channelPoint: 'b:0',
    remoteAlias: 'Kraken',
    capacitySat: 1_000_000,
    localBalanceSat: 100_000,
    remoteBalanceSat: 900_000,
    uptimeRatio: 0.87,
  }),
  makeChannel({
    channelPoint: 'c:0',
    remoteAlias: 'Boltz',
    capacitySat: 2_000_000,
    localBalanceSat: 1_000_000,
    remoteBalanceSat: 1_000_000,
    active: false,
    uptimeRatio: 0.5,
  }),
];

function setup() {
  const settings = new SettingsStore();
  const transport = new FakeTransport(makeSummary(), CHANNELS);
  const store = new ChannelStore(transport, settings, CHANNELS);
  return { store, settings, transport };
}

describe('filtering', () => {
  it('starts with every channel visible', () => {
    const { store } = setup();
    expect(store.visibleChannels).toHaveLength(3);
  });

  it('narrows on alias, case-insensitively', () => {
    const { store } = setup();
    store.setQuery('kra');
    expect(store.visibleChannels.map((vm) => vm.channel.remoteAlias)).toEqual(['Kraken']);
  });

  it('hides inactive channels when the setting is on', () => {
    const { store, settings } = setup();
    settings.setHideInactive(true);
    expect(store.visibleChannels.map((vm) => vm.channel.remoteAlias)).not.toContain('Boltz');
  });

  it('combines the query and the inactive filter', () => {
    const { store, settings } = setup();
    settings.setHideInactive(true);
    store.setQuery('boltz');
    expect(store.visibleChannels).toHaveLength(0);
  });
});

describe('sorting', () => {
  it('defaults to largest capacity first', () => {
    const { store } = setup();
    expect(store.visibleChannels.map((vm) => vm.channel.capacitySat)).toEqual([
      5_000_000, 2_000_000, 1_000_000,
    ]);
  });

  it('flips direction when the active column is clicked again', () => {
    const { store } = setup();
    store.sortBy('capacity');
    expect(store.sortDirection).toBe('asc');
    expect(store.visibleChannels[0]?.channel.capacitySat).toBe(1_000_000);
  });

  it('starts a newly chosen numeric column descending', () => {
    const { store } = setup();
    store.sortBy('uptime');
    expect(store.sortDirection).toBe('desc');
    expect(store.visibleChannels[0]?.channel.remoteAlias).toBe('ACINQ');
  });

  it('starts an alphabetical column ascending', () => {
    const { store } = setup();
    store.sortBy('alias');
    expect(store.sortDirection).toBe('asc');
    expect(store.visibleChannels.map((vm) => vm.channel.remoteAlias)).toEqual([
      'ACINQ',
      'Boltz',
      'Kraken',
    ]);
  });

  it('sorts by liquidity ratio rather than absolute balance', () => {
    const { store } = setup();
    store.sortBy('ratio');
    // Kraken is 10% local, so ascending order puts it first.
    store.sortBy('ratio');
    expect(store.visibleChannels[0]?.channel.remoteAlias).toBe('Kraken');
  });
});

describe('totals', () => {
  it('sums only the rows currently visible', () => {
    const { store, settings } = setup();
    settings.setHideInactive(true);
    expect(store.totals.capacitySat).toBe(6_000_000);
  });
});

describe('view model identity', () => {
  it('reuses view models across re-reads so React sees stable props', () => {
    const { store } = setup();
    const first = store.visibleChannels[0];
    store.setQuery('');
    expect(store.visibleChannels[0]).toBe(first);
  });

  it('rebuilds a view model when its channel object is replaced', () => {
    const { store } = setup();
    const first = store.allViewModels[0];
    store.channels = [{ ...CHANNELS[0]!, localBalanceSat: 1 }, ...CHANNELS.slice(1)];
    expect(store.allViewModels[0]).not.toBe(first);
  });
});

describe('refresh', () => {
  it('replaces the channel list on success', async () => {
    const { store, transport } = setup();
    transport.setChannels([makeChannel({ channelPoint: 'z:0', remoteAlias: 'New' })]);

    await store.refresh();

    expect(store.channels).toHaveLength(1);
    expect(store.error).toBeNull();
    expect(store.loading).toBe(false);
  });

  it('keeps the previous list and surfaces the error when the node is unreachable', async () => {
    const { store, transport } = setup();
    transport.failWith = new Error('connection to litd was reset');

    await store.refresh();

    expect(store.channels).toHaveLength(3);
    expect(store.error).toMatch(/litd was reset/);
    expect(store.loading).toBe(false);
  });

  it('lets the newest refresh win when two overlap', async () => {
    const { store, transport } = setup();
    transport.block();

    const stale = store.refresh();
    transport.setChannels([makeChannel({ channelPoint: 'z:0', remoteAlias: 'Fresh' })]);
    const fresh = store.refresh();
    transport.release();
    await Promise.all([stale, fresh]);

    expect(store.channels.map((c) => c.remoteAlias)).toEqual(['Fresh']);
  });

  it('notifies observers exactly once per settled refresh', async () => {
    const { store } = setup();
    let renders = 0;
    const dispose = autorun(() => {
      void store.visibleChannels.length;
      renders += 1;
    });

    await store.refresh();
    dispose();

    // One initial run plus the update; a store that mutated field-by-field
    // outside an action would fire several times and thrash the table.
    expect(renders).toBe(2);
  });
});

describe('selection', () => {
  it('resolves the selected channel point to a view model', () => {
    const { store } = setup();
    store.select('b:0');
    expect(store.selected?.channel.remoteAlias).toBe('Kraken');
  });

  it('returns null for a channel that has since closed', () => {
    const { store } = setup();
    store.select('gone:0');
    expect(store.selected).toBeNull();
  });
});
