/**
 * Active session tab shared across routes. The tab list lives on the game page,
 * but the calculator reads the same selection as the current table.
 */
import { createSignal } from 'solid-js';

import type { Session } from '../../store/sessions';

const [selectedId, setSelectedId] = createSignal<string | undefined>(undefined);

/** Id of the selected game tab; `undefined` until the user picks one. */
export function activeSessionId(): string | undefined {
  return selectedId();
}

/** Selected tab, falling back to the newest session when the id is gone. */
export function resolveActiveSession(
  sessions: readonly Session[],
  selected: string | undefined,
): Session | undefined {
  return sessions.find(session => session.id === selected) ?? sessions.at(-1);
}

export function setActiveSessionId(id: string | undefined): void {
  setSelectedId(id);
}
