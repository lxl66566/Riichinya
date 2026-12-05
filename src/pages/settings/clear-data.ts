/**
 * Storage keys that no store owns, removed by 「清空所有数据」: the calculator
 * draft kept for the next visit and the diagnostic copy of sessions dropped at
 * load. Sessions and settings are reset through their stores so the in-memory
 * signals stay in sync.
 */
import { storageKey, type StorageLike } from '../../store/persistence';
import { DROPPED_SESSIONS_STORAGE_NAME } from '../../store/sessions';
import { HAND_DRAFT_STORAGE_NAME } from '../calculator/input-state';

const AUXILIARY_STORAGE_NAMES: readonly string[] = [
  HAND_DRAFT_STORAGE_NAME,
  DROPPED_SESSIONS_STORAGE_NAME,
];

export function clearAuxiliaryStorage(storage?: StorageLike): void {
  const target = storage ?? browserStorage();
  for (const name of AUXILIARY_STORAGE_NAMES) {
    try {
      target?.removeItem(storageKey(name));
    } catch {
      // Blocked storage never held a value to clear.
    }
  }
}

function browserStorage(): StorageLike | undefined {
  try {
    return typeof window === 'undefined' ? undefined : window.localStorage;
  } catch {
    return undefined;
  }
}
