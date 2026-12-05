/**
 * Global preferences. Everything calculator- or session-specific lives with its
 * own store; this module only keeps the switches every page reads.
 */
import * as v from 'valibot';

import type { RuleKind } from '../core/types';
import type { Locale } from '../i18n/locale';
import {
  createPersistentSignal,
  type PersistentSignal,
  type StorageLike,
} from './persistence';

/** Bumped when the stored settings payload changes shape. */
export const SETTINGS_VERSION = 1;

export interface Settings {
  /** UI language; `zh` when a stored payload predates the switch. */
  locale: Locale;
  /** Rule preset used as the default for new calculators and sessions. */
  rule: RuleKind;
  version: number;
}

export const settingsSchema = v.object({
  locale: v.optional(v.picklist(['ja', 'zh']), 'zh'),
  rule: v.picklist(['sanma', 'yonma']),
  version: v.literal(SETTINGS_VERSION),
});

export const defaultSettings: Settings = {
  locale: 'zh',
  rule: 'yonma',
  version: SETTINGS_VERSION,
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
    { storage },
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
