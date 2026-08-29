import Dexie, { type Table } from 'dexie';

import type { Channel } from '@/lib/types';
import type { Unit } from '@/lib/format';

/**
 * Browser persistence.
 *
 * Two things are worth keeping across reloads: operator preferences, and the
 * last channel snapshot — so the channels view paints real rows immediately
 * instead of a spinner while the tunnel re-handshakes. Nothing here is
 * authoritative; it is a cache that the next successful fetch overwrites.
 */

export interface PersistedSettings {
  id: 'singleton';
  unit: Unit;
  hideInactive: boolean;
  pairingPhrase: string;
  mailboxHost: string;
}

export interface ChannelSnapshot {
  channelPoint: string;
  capturedAt: number;
  capacitySat: number;
  localBalanceSat: number;
  remoteBalanceSat: number;
  remoteAlias: string;
  active: boolean;
}

export const DEFAULT_SETTINGS: PersistedSettings = {
  id: 'singleton',
  unit: 'sat',
  hideInactive: false,
  pairingPhrase: '',
  mailboxHost: 'mailbox.terminal.lightning.today:443',
};

class TerminalDb extends Dexie {
  settings!: Table<PersistedSettings, string>;
  channelSnapshots!: Table<ChannelSnapshot, string>;

  constructor() {
    super('terminal-web-demo');
    this.version(1).stores({
      settings: 'id',
      channelSnapshots: 'channelPoint, capturedAt',
    });
  }
}

let db: TerminalDb | null = null;

/**
 * IndexedDB is missing under SSR and can throw on access in private-mode
 * Safari or when a browser blocks site data. Every caller treats persistence as
 * best-effort so a storage failure degrades to "no cache", never a broken page.
 */
function getDb(): TerminalDb | null {
  if (typeof indexedDB === 'undefined') return null;
  try {
    db ??= new TerminalDb();
    return db;
  } catch {
    return null;
  }
}

export async function loadSettings(): Promise<PersistedSettings> {
  const database = getDb();
  if (!database) return DEFAULT_SETTINGS;
  try {
    const stored = await database.settings.get('singleton');
    return { ...DEFAULT_SETTINGS, ...stored, id: 'singleton' };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function saveSettings(settings: PersistedSettings): Promise<void> {
  const database = getDb();
  if (!database) return;
  try {
    await database.settings.put({ ...settings, id: 'singleton' });
  } catch {
    /* best effort */
  }
}

export async function saveChannelSnapshot(
  channels: Channel[],
  capturedAt = Date.now(),
): Promise<void> {
  const database = getDb();
  if (!database) return;
  try {
    await database.transaction('rw', database.channelSnapshots, async () => {
      await database.channelSnapshots.clear();
      await database.channelSnapshots.bulkPut(
        channels.map((channel) => ({
          channelPoint: channel.channelPoint,
          capturedAt,
          capacitySat: channel.capacitySat,
          localBalanceSat: channel.localBalanceSat,
          remoteBalanceSat: channel.remoteBalanceSat,
          remoteAlias: channel.remoteAlias,
          active: channel.active,
        })),
      );
    });
  } catch {
    /* best effort */
  }
}

export async function loadChannelSnapshot(): Promise<ChannelSnapshot[]> {
  const database = getDb();
  if (!database) return [];
  try {
    return await database.channelSnapshots.toArray();
  } catch {
    return [];
  }
}

/** Test seam: closes and forgets the singleton so each test gets a clean db. */
export function __resetDb(): void {
  db?.close();
  db = null;
}
