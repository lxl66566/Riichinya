import { describe, expect, it, vi } from 'vitest';

import { FakeStorage } from './fake-storage';
import { loadStored, storageKey } from './persistence';
import {
  createSettingsStore,
  defaultSettings,
  migrateSettings,
  type Settings,
  settingsSchema,
} from './settings';

/** Storage version of the envelope without validating the rest of the payload. */
function storedVersion(storage: FakeStorage): unknown {
  const envelope = JSON.parse(
    storage.getItem(storageKey('settings')) ?? 'null',
  ) as {
    version?: unknown;
  };
  return envelope.version;
}

describe('settings store', () => {
  it('persists the rule and restores it on the next load', () => {
    const storage = new FakeStorage();
    const store = createSettingsStore(storage);
    expect(store.value()).toEqual(defaultSettings);

    store.setRule('sanma');
    expect(store.value().rule).toBe('sanma');
    expect(store.flush()).toBe(true);
    expect(
      loadStored('settings', settingsSchema, defaultSettings, { storage }),
    ).toEqual({ locale: 'zh', rule: 'sanma' });

    const reloaded = createSettingsStore(storage);
    expect(reloaded.value().rule).toBe('sanma');
    store.dispose();
    reloaded.dispose();
  });

  it('persists the language and defaults a payload without one to Chinese', () => {
    const storage = new FakeStorage();
    const store = createSettingsStore(storage);
    store.setLocale('ja');
    store.flush();
    store.dispose();

    const reloaded = createSettingsStore(storage);
    expect(reloaded.value().locale).toBe('ja');
    reloaded.dispose();

    // A payload written before the language switch restores the Chinese UI;
    // the shipped payload also carried a `version` field of its own.
    storage.setItem(
      storageKey('settings'),
      JSON.stringify({ data: { rule: 'yonma', version: 1 }, version: 1 }),
    );
    const legacy = createSettingsStore(storage);
    expect(legacy.value()).toEqual({ locale: 'zh', rule: 'yonma' });
    legacy.dispose();

    storage.setItem(
      storageKey('settings'),
      JSON.stringify({
        data: { locale: 'ja', rule: 'yonma', version: 1 },
        version: 1,
      }),
    );
    const shipped = createSettingsStore(storage);
    expect(shipped.value()).toEqual({ locale: 'ja', rule: 'yonma' });
    shipped.dispose();
  });

  it('migrates a payload from storage version 0', () => {
    const storage = new FakeStorage();
    storage.setItem(
      storageKey('settings'),
      JSON.stringify({ data: { rule: 'sanma' }, version: 0 }),
    );

    // Without the hook the store would fall back to the defaults.
    const store = createSettingsStore(storage);
    expect(store.value().rule).toBe('sanma');
    // The upgraded payload replaces the envelope, so the hook runs once.
    expect(storedVersion(storage)).toBe(1);
    store.dispose();
  });

  it('keeps stored settings across the next storage version', () => {
    const storage = new FakeStorage();
    const settings: Settings = { locale: 'ja', rule: 'sanma' };
    storage.setItem(
      storageKey('settings'),
      JSON.stringify({ data: settings, version: 1 }),
    );

    expect(
      loadStored('settings', settingsSchema, defaultSettings, {
        migrate: migrateSettings,
        storage,
        version: 2,
      }),
    ).toEqual(settings);
  });

  it('falls back to the default when the stored payload is stale', () => {
    const storage = new FakeStorage();
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    storage.setItem(
      storageKey('settings'),
      JSON.stringify({ data: { rule: 'chinese' }, version: 1 }),
    );

    const store = createSettingsStore(storage);
    expect(store.value()).toEqual(defaultSettings);
    store.dispose();
    vi.restoreAllMocks();
  });
});
