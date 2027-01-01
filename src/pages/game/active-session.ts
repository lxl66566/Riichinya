/**
 * Active session tab shared across routes. The tab list lives on the game page,
 * but the calculator reads the same selection as the current table. The id
 * persists in storage, so a reload keeps the tab, and a write from another
 * browser tab moves this page to the same session.
 */
import * as v from 'valibot';

import {
  createPersistentSignal,
  type PersistentSignal,
  type StorageLike,
} from '../../store/persistence';
import type { Session } from '../../store/sessions';

/** Storage key name of the selected session tab. */
export const ACTIVE_SESSION_STORAGE_NAME = 'active-session';

const activeSessionSchema = v.optional(v.string());

export function createActiveSessionStore(
  storage?: StorageLike,
): PersistentSignal<string | undefined> {
  return createPersistentSignal(
    ACTIVE_SESSION_STORAGE_NAME,
    activeSessionSchema,
    undefined,
    { storage },
  );
}

let shared: PersistentSignal<string | undefined> | undefined;

/** Id of the selected game tab; `undefined` until the user picks one. */
export function activeSessionId(): string | undefined {
  return getStore().value();
}

/** Selected tab, falling back to the newest session when the id is gone. */
export function resolveActiveSession(
  sessions: readonly Session[],
  selected: string | undefined,
): Session | undefined {
  return sessions.find(session => session.id === selected) ?? sessions.at(-1);
}

export function setActiveSessionId(id: string | undefined): void {
  getStore().set(id);
}

/** Shared store, created on first use so imports stay pure. */
function getStore(): PersistentSignal<string | undefined> {
  shared ??= createActiveSessionStore();
  return shared;
}
