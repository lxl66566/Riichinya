/**
 * Storage keys that no store owns, removed by 「清空所有数据」: the calculator
 * draft kept for the next visit and the diagnostic copy of sessions dropped at
 * load. Sessions and settings are reset through their stores so the in-memory
 * signals stay in sync; the session write is flushed and confirmed before the
 * auxiliary keys go, so a rejected write leaves the dropped-sessions backup
 * that can still restore the old sessions.
 */
import { storageKeys, type StorageLike } from '../../store/persistence';
import {
  DROPPED_SESSIONS_STORAGE_NAME,
  type SessionsStore,
} from '../../store/sessions';
import { HAND_DRAFT_STORAGE_NAME } from '../calculator/input-state';
import { ACTIVE_SESSION_STORAGE_NAME } from '../game/active-session';

const AUXILIARY_STORAGE_NAMES: readonly string[] = [
  ACTIVE_SESSION_STORAGE_NAME,
  HAND_DRAFT_STORAGE_NAME,
  DROPPED_SESSIONS_STORAGE_NAME,
];

export function clearAuxiliaryStorage(storage?: StorageLike): void {
  const target = storage ?? browserStorage();
  for (const name of AUXILIARY_STORAGE_NAMES) {
    // Every version of the key goes, so a build that migrated an older payload
    // leaves no copy behind.
    for (const key of storageKeys(name)) {
      try {
        target?.removeItem(key);
      } catch {
        // Blocked storage never held a value to clear.
      }
    }
  }
}

/**
 * Clears the session list, then the auxiliary keys once that write is
 * confirmed; false when storage rejected the session reset, leaving the
 * stored sessions and their dropped-sessions backup untouched.
 */
export function clearSessionsAndAuxiliary(
  sessions: SessionsStore,
  storage?: StorageLike,
): boolean {
  sessions.replaceSessions([]);
  const persisted = sessions.flush();
  if (persisted) {
    clearAuxiliaryStorage(storage);
  }
  return persisted;
}

function browserStorage(): StorageLike | undefined {
  try {
    return typeof window === 'undefined' ? undefined : window.localStorage;
  } catch {
    return undefined;
  }
}
