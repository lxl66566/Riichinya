/**
 * Global preferences. Everything calculator- or session-specific lives with its
 * own store; this module only keeps the switches every page reads.
 *
 * Storage versioning comes from the persistence envelope, so the payload holds
 * only the preferences themselves.
 */
import * as v from 'valibot';

import type { RuleKind } from '../core/types';
import type { Locale } from '../i18n/locale';
import {
  createPersistentSignal,
  type PersistentSignal,
  type StorageLike,
} from './persistence';

export interface Settings {
  /** UI language; `zh` when a stored payload predates the switch. */
  locale: Locale;
  /** Rule preset used as the default for new calculators and sessions. */
  rule: RuleKind;
}

export const settingsSchema = v.object({
  locale: v.optional(v.picklist(['ja', 'zh']), 'zh'),
  rule: v.picklist(['sanma', 'yonma']),
});

export const defaultSettings: Settings = {
  locale: 'zh',
  rule: 'yonma',
};

export interface SettingsStore extends PersistentSignal<Settings> {
  setLocale(locale: Locale): void;
  setRule(rule: RuleKind): void;
}

export function createSettingsStore(storage?: StorageLike): SettingsStore {
  const persisted = createPersistentSignal(
    'settings',
    settingsSchema,
    defaultSettings,
    { migrate: migrateSettings, storage },
  );
  return {
    ...persisted,
    setLocale: (locale: Locale) => {
      persisted.set(previous => ({ ...previous, locale }));
    },
    setRule: (rule: RuleKind) => {
      persisted.set(previous => ({ ...previous, rule }));
    },
  };
}

let shared: SettingsStore | undefined;

/** App-wide settings store, created on first use so imports stay pure. */
export function getSettingsStore(): SettingsStore {
  shared ??= createSettingsStore();
  return shared;
}

/**
 * Upgrades a payload written by an older storage version. The settings schema
 * has not changed across storage versions, so every older payload passes
 * through; a legacy payload's own `version` field is dropped by the schema.
 * A schema change adds its conversion branch here.
 */
export function migrateSettings(data: unknown): unknown {
  return data;
}
