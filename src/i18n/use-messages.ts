/** Reactive accessor of the copy for the language chosen in the settings. */
import type { Accessor } from 'solid-js';

import { getSettingsStore } from '../store/settings';
import { messagesFor, type Messages } from './messages';

export function useMessages(): Accessor<Messages> {
  const settings = getSettingsStore();
  return () => messagesFor(settings.value().locale);
}
