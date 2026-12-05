import type { Accessor } from 'solid-js';

import { getSettingsStore } from '../store/settings';
import type { Locale } from './locale';
import { messagesFor, type Messages } from './messages';

/** Reactive accessor of the locale chosen in the settings. */
export function useLocale(): Accessor<Locale> {
  const settings = getSettingsStore();
  return () => settings.value().locale;
}

/** Reactive accessor of the copy for the language chosen in the settings. */
export function useMessages(): Accessor<Messages> {
  const settings = getSettingsStore();
  return () => messagesFor(settings.value().locale);
}
