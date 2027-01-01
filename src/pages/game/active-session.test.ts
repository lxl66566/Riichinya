import { describe, expect, it } from 'vitest';

import { FakeStorage } from '../../store/fake-storage';
import { STORAGE_VERSION, storageKey } from '../../store/persistence';
import { createSession, type Session } from '../../store/sessions';
import {
  ACTIVE_SESSION_STORAGE_NAME,
  createActiveSessionStore,
  resolveActiveSession,
} from './active-session';

function sessionOf(name: string): Session {
  return createSession({
    createdAt: 0,
    name,
    playerNames: ['甲', '乙', '丙', '丁'],
    rule: 'yonma',
  });
}

describe('active session resolution', () => {
  it('returns the selected tab when it still exists', () => {
    const first = sessionOf('第一桌');
    const second = sessionOf('第二桌');

    expect(resolveActiveSession([first, second], first.id)).toBe(first);
  });

  it('falls back to the newest session for an unset or stale id', () => {
    const first = sessionOf('第一桌');
    const second = sessionOf('第二桌');

    expect(resolveActiveSession([first, second], undefined)).toBe(second);
    expect(resolveActiveSession([first, second], 'gone')).toBe(second);
  });

  it('returns undefined for an empty list', () => {
    expect(resolveActiveSession([], 'anything')).toBeUndefined();
  });
});

describe('active session persistence', () => {
  it('writes the selection so a fresh store loads it back', () => {
    const storage = new FakeStorage();
    const first = createActiveSessionStore(storage);
    first.set('session-1');
    expect(first.flush()).toBe(true);

    expect(storage.getItem(storageKey(ACTIVE_SESSION_STORAGE_NAME))).toBe(
      JSON.stringify({ data: 'session-1', version: STORAGE_VERSION }),
    );

    const second = createActiveSessionStore(storage);
    expect(second.value()).toBe('session-1');
  });

  it('clears the selection by storing an empty payload', () => {
    const storage = new FakeStorage();
    const first = createActiveSessionStore(storage);
    first.set('session-1');
    expect(first.flush()).toBe(true);
    first.set(undefined);
    expect(first.flush()).toBe(true);

    expect(storage.getItem(storageKey(ACTIVE_SESSION_STORAGE_NAME))).toBe(
      JSON.stringify({ version: STORAGE_VERSION }),
    );

    const second = createActiveSessionStore(storage);
    expect(second.value()).toBeUndefined();
  });

  it('rejects a stored payload that is not a string', () => {
    const storage = new FakeStorage();
    storage.setItem(
      storageKey(ACTIVE_SESSION_STORAGE_NAME),
      JSON.stringify({ data: 42, version: STORAGE_VERSION }),
    );

    expect(createActiveSessionStore(storage).value()).toBeUndefined();
  });
});
