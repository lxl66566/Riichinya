import { describe, expect, it } from 'vitest';

import { FakeStorage } from '../../store/fake-storage';
import { storageKey } from '../../store/persistence';
import { DROPPED_SESSIONS_STORAGE_NAME } from '../../store/sessions';
import { HAND_DRAFT_STORAGE_NAME } from '../calculator/input-state';
import { clearAuxiliaryStorage } from './clear-data';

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
