import { describe, expect, it } from 'vitest';

import { FakeStorage } from '../../store/fake-storage';
import { loadStored, storageKey } from '../../store/persistence';
import {
  createSession,
  createSessionsStore,
  DROPPED_SESSIONS_STORAGE_NAME,
  SESSIONS_STORAGE_NAME,
  sessionsSchema,
  type Session,
} from '../../store/sessions';
import { HAND_DRAFT_STORAGE_NAME } from '../calculator/input-state';
import { clearAuxiliaryStorage, clearSessionsAndAuxiliary } from './clear-data';

/** Backend that rejects writes while `blocked` is set, like an exhausted quota. */
class BlockedStorage extends FakeStorage {
  blocked = false;

  override setItem(key: string, value: string): void {
    if (this.blocked) {
      throw new Error('quota exceeded');
    }
    super.setItem(key, value);
  }
}

function seededSession(): Session {
  return createSession({
    createdAt: 1_700_000_000_000,
    name: '测试对局',
    playerNames: ['甲', '乙', '丙', '丁'],
    rule: 'yonma',
  });
}

describe('clearAuxiliaryStorage', () => {
  it('removes the calculator draft and the dropped-session backup', () => {
    const storage = new FakeStorage();
    storage.setItem(storageKey(HAND_DRAFT_STORAGE_NAME), '{}');
    storage.setItem(storageKey(DROPPED_SESSIONS_STORAGE_NAME), '[]');

    clearAuxiliaryStorage(storage);

    expect(storage.getItem(storageKey(HAND_DRAFT_STORAGE_NAME))).toBeNull();
    expect(
      storage.getItem(storageKey(DROPPED_SESSIONS_STORAGE_NAME)),
    ).toBeNull();
  });

  it('keeps the keys the stores own', () => {
    const storage = new FakeStorage();
    storage.setItem(storageKey('settings'), '{}');
    storage.setItem(storageKey('sessions'), '[]');

    clearAuxiliaryStorage(storage);

    expect(storage.getItem(storageKey('settings'))).toBe('{}');
    expect(storage.getItem(storageKey('sessions'))).toBe('[]');
  });

  it('swallows a storage that rejects removal', () => {
    const storage = new FakeStorage();
    storage.removeItem = () => {
      throw new Error('blocked');
    };

    expect(() => {
      clearAuxiliaryStorage(storage);
    }).not.toThrow();
  });
});

describe('clearSessionsAndAuxiliary', () => {
  it('clears the session list and the auxiliary keys after the write', () => {
    const storage = new FakeStorage();
    const store = createSessionsStore(storage);
    store.addSession(seededSession());
    store.flush();
    storage.setItem(storageKey(HAND_DRAFT_STORAGE_NAME), '{}');
    storage.setItem(storageKey(DROPPED_SESSIONS_STORAGE_NAME), '[]');

    expect(clearSessionsAndAuxiliary(store, storage)).toBe(true);
    expect(store.value()).toEqual([]);
    expect(
      loadStored(SESSIONS_STORAGE_NAME, sessionsSchema, [], { storage }),
    ).toEqual([]);
    expect(storage.getItem(storageKey(HAND_DRAFT_STORAGE_NAME))).toBeNull();
    expect(
      storage.getItem(storageKey(DROPPED_SESSIONS_STORAGE_NAME)),
    ).toBeNull();

    store.dispose();
  });

  it('keeps the stored sessions and the dropped backup when the write is rejected', () => {
    const storage = new BlockedStorage();
    const session = seededSession();
    storage.setItem(
      storageKey(SESSIONS_STORAGE_NAME),
      JSON.stringify({ data: [session], version: 1 }),
    );
    storage.setItem(storageKey(DROPPED_SESSIONS_STORAGE_NAME), 'backup');
    const store = createSessionsStore(storage);
    storage.blocked = true;

    expect(clearSessionsAndAuxiliary(store, storage)).toBe(false);
    // The stored sessions would reappear after a reload, so the dropped
    // backup they were guarded by must survive the failed clear.
    expect(
      loadStored(SESSIONS_STORAGE_NAME, sessionsSchema, [], { storage }),
    ).toEqual([session]);
    expect(storage.getItem(storageKey(DROPPED_SESSIONS_STORAGE_NAME))).toBe(
      'backup',
    );

    store.dispose();
  });
});
