import { SettingsStore } from '@/store/SettingsStore';
import { ChannelViewModel } from '@/viewmodels/ChannelViewModel';
import { makeChannel } from '@/test-utils';

function vmFor(overrides: Parameters<typeof makeChannel>[0]) {
  return new ChannelViewModel(makeChannel(overrides), new SettingsStore());
}

describe('liquidity classification', () => {
  it.each([
    [50_000, 950_000, 'depleted'], //  5% local — cannot send
    [300_000, 700_000, 'remote-heavy'],
    [500_000, 500_000, 'balanced'],
    [700_000, 300_000, 'local-heavy'],
    [960_000, 40_000, 'depleted'], // 96% local — cannot receive
  ])('%s local / %s remote is %s', (local, remote, expected) => {
    expect(vmFor({ localBalanceSat: local, remoteBalanceSat: remote }).health).toBe(expected);
  });

  it('distinguishes the two ways a channel is depleted', () => {
    expect(vmFor({ localBalanceSat: 10_000, remoteBalanceSat: 990_000 }).healthLabel).toBe(
      'Low outbound',
    );
    expect(vmFor({ localBalanceSat: 990_000, remoteBalanceSat: 10_000 }).healthLabel).toBe(
      'Low inbound',
    );
  });

  it('treats an empty channel as 0% local rather than dividing by zero', () => {
    const vm = vmFor({ localBalanceSat: 0, remoteBalanceSat: 0 });
    expect(vm.localRatio).toBe(0);
    expect(Number.isNaN(vm.localRatio)).toBe(false);
  });
});

describe('spendable balance', () => {
  it('subtracts the channel reserve from the local balance', () => {
    const vm = vmFor({ localBalanceSat: 500_000, localChanReserveSat: 10_000 });
    expect(vm.sendableSat).toBe(490_000);
  });

  it('never reports a negative spendable balance', () => {
    const vm = vmFor({ localBalanceSat: 5_000, localChanReserveSat: 10_000 });
    expect(vm.sendableSat).toBe(0);
  });
});

describe('swap eligibility', () => {
  it('requires spendable outbound above the swap minimum for Loop Out', () => {
    // 260k local minus a 10k reserve leaves 250k spendable: exactly the floor.
    expect(
      vmFor({ localBalanceSat: 260_000, localChanReserveSat: 10_000 }).canLoopOut,
    ).toBe(true);
    expect(
      vmFor({ localBalanceSat: 259_000, localChanReserveSat: 10_000 }).canLoopOut,
    ).toBe(false);
  });

  it('rules out an inactive channel in both directions', () => {
    const vm = vmFor({
      active: false,
      localBalanceSat: 900_000,
      remoteBalanceSat: 900_000,
    });
    expect(vm.canLoopOut).toBe(false);
    expect(vm.canLoopIn).toBe(false);
  });
});

describe('search matching', () => {
  const vm = vmFor({ remoteAlias: 'ACINQ', chanId: '812345000000000000' });

  it.each(['acinq', 'ACINQ', '8123450'])('matches %s', (query) => {
    expect(vm.matches(query)).toBe(true);
  });

  it('does not match an unrelated query', () => {
    expect(vm.matches('kraken')).toBe(false);
  });

  it('matches everything on an empty query', () => {
    expect(vm.matches('')).toBe(true);
  });
});

describe('formatting follows the unit setting', () => {
  it('re-renders amounts when the operator switches to BTC', () => {
    const settings = new SettingsStore();
    const vm = new ChannelViewModel(makeChannel({ capacitySat: 1_000_000 }), settings);

    expect(vm.formattedCapacity).toBe('1,000,000');
    settings.setUnit('btc');
    expect(vm.formattedCapacity).toBe('0.01000000');
  });
});
