import { describe, expect, it, vi } from 'vitest';

import { FakeStorage } from './fake-storage';
import { loadStored, storageKey } from './persistence';
import {
  createSettingsStore,
  defaultSettings,
  SETTINGS_VERSION,
  settingsSchema,
} from './settings';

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
    ).toEqual({ rule: 'sanma', version: SETTINGS_VERSION });

    const reloaded = createSettingsStore(storage);
    expect(reloaded.value().rule).toBe('sanma');
    store.dispose();
    reloaded.dispose();
  });

  it('falls back to the default when the stored payload is stale', () => {
    const storage = new FakeStorage();
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    storage.setItem(
      storageKey('settings'),
      JSON.stringify({ data: { rule: 'sanma', version: 0 }, version: 1 }),
    );

    const store = createSettingsStore(storage);
    expect(store.value()).toEqual(defaultSettings);
    store.dispose();
    vi.restoreAllMocks();
  });
});
