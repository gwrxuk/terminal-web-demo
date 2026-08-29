import { makeAutoObservable, reaction, runInAction } from 'mobx';

import { DEFAULT_SETTINGS, loadSettings, saveSettings } from '@/lib/db';
import type { PersistedSettings } from '@/lib/db';
import type { Unit } from '@/lib/format';

/**
 * Operator preferences, mirrored into IndexedDB.
 *
 * Defaults are applied synchronously so the first server-rendered paint is
 * correct for a new visitor; the stored values are read asynchronously after
 * mount and applied in one action. Writing before `hydrated` is set would
 * persist the defaults over the user's real choices on a slow read.
 */
export class SettingsStore {
  unit: Unit = DEFAULT_SETTINGS.unit;
  hideInactive = DEFAULT_SETTINGS.hideInactive;
  pairingPhrase = DEFAULT_SETTINGS.pairingPhrase;
  mailboxHost = DEFAULT_SETTINGS.mailboxHost;
  hydrated = false;

  private disposePersist: (() => void) | null = null;

  constructor() {
    makeAutoObservable(this, {}, { autoBind: true });
  }

  get snapshot(): PersistedSettings {
    return {
      id: 'singleton',
      unit: this.unit,
      hideInactive: this.hideInactive,
      pairingPhrase: this.pairingPhrase,
      mailboxHost: this.mailboxHost,
    };
  }

  async hydrate(): Promise<void> {
    if (this.hydrated) return;
    const stored = await loadSettings();
    runInAction(() => {
      this.unit = stored.unit;
      this.hideInactive = stored.hideInactive;
      this.pairingPhrase = stored.pairingPhrase;
      this.mailboxHost = stored.mailboxHost;
      this.hydrated = true;
    });

    // Written on every change rather than debounced: a preference the operator
    // set and then reloaded away from has to survive, and these records are a
    // handful of fields.
    this.disposePersist = reaction(
      () => this.snapshot,
      (snapshot) => void saveSettings(snapshot),
    );
  }

  setUnit(unit: Unit): void {
    this.unit = unit;
  }

  toggleUnit(): void {
    this.unit = this.unit === 'sat' ? 'btc' : 'sat';
  }

  setHideInactive(hide: boolean): void {
    this.hideInactive = hide;
  }

  setPairingPhrase(phrase: string): void {
    this.pairingPhrase = phrase;
  }

  setMailboxHost(host: string): void {
    this.mailboxHost = host;
  }

  dispose(): void {
    this.disposePersist?.();
    this.disposePersist = null;
  }
}
