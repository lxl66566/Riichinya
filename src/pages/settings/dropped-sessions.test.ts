import { describe, expect, it } from 'vitest';

import { FakeStorage } from '../../store/fake-storage';
import { storageKey } from '../../store/persistence';
import {
  createSession,
  DROPPED_SESSIONS_STORAGE_NAME,
  type Session,
} from '../../store/sessions';
import {
  inspectDroppedSessions,
  planDroppedRestore,
  restoreDroppedSessions,
  rewriteDroppedSessions,
} from './dropped-sessions';

const CREATED_AT = 1_700_000_000_000;

/** A schema-valid session the store refuses: a 四麻 table with one uma slot. */
function brokenSession(): Session {
  return { ...droppedSession('坏对局'), uma: [15] };
}

function droppedSession(name: string): Session {
  return createSession({
    createdAt: CREATED_AT,
    name,
    playerNames: ['甲', '乙', '丙', '丁'],
    rule: 'yonma',
  });
}

function seedDropped(
  storage: FakeStorage,
  payload: unknown,
  version = 1,
): void {
  storage.setItem(
    storageKey(DROPPED_SESSIONS_STORAGE_NAME),
    JSON.stringify({ data: payload, version }),
  );
}

describe('inspectDroppedSessions', () => {
  it('reports an empty slot', () => {
    expect(inspectDroppedSessions(new FakeStorage())).toBeUndefined();
  });

  it('reads the verbatim copy of a payload the store could not load', () => {
    const storage = new FakeStorage();
    const session = droppedSession('隔离对局');
    // `backupRejectedPayload` copies the sessions envelope, so the payload sits behind `data`.
    seedDropped(storage, [session]);

    const slot = inspectDroppedSessions(storage);
    expect(slot?.readable).toBe(true);
    expect(slot?.sessions).toEqual([session]);
    expect(slot?.raw).toBe(
      storage.getItem(storageKey(DROPPED_SESSIONS_STORAGE_NAME)),
    );
  });

  it('reads a payload written without an envelope', () => {
    const storage = new FakeStorage();
    const session = droppedSession('裸负载');
    storage.setItem(
      storageKey(DROPPED_SESSIONS_STORAGE_NAME),
      JSON.stringify([session]),
    );

    expect(inspectDroppedSessions(storage)?.sessions).toEqual([session]);
  });

  it('keeps the raw text when it is not a session list', () => {
    const storage = new FakeStorage();
    storage.setItem(
      storageKey(DROPPED_SESSIONS_STORAGE_NAME),
      '{"data": {"x":',
    );

    const slot = inspectDroppedSessions(storage);
    expect(slot?.readable).toBe(false);
    expect(slot?.sessions).toEqual([]);
    expect(slot?.raw).toBe('{"data": {"x":');
  });

  it('disables restoring a payload from a newer storage version', () => {
    const storage = new FakeStorage();
    seedDropped(storage, [droppedSession('未来对局')], 2);

    const slot = inspectDroppedSessions(storage);
    expect(slot?.readable).toBe(false);
    expect(slot?.sessions).toEqual([]);
    expect(slot?.raw).toContain('未来对局');
  });
});

describe('planDroppedRestore', () => {
  it('accepts valid sessions and keeps the rejected ones quarantined', () => {
    const good = droppedSession('好对局');
    const plan = planDroppedRestore([good, brokenSession()], []);

    expect(plan.accepted).toEqual([good]);
    expect(plan.rejected).toHaveLength(1);
  });

  it('keeps sessions whose id already exists', () => {
    const session = droppedSession('重复对局');
    const plan = planDroppedRestore([session], [session]);

    expect(plan.accepted).toEqual([]);
    expect(plan.rejected).toEqual([session]);
  });
});

describe('restoreDroppedSessions', () => {
  it('rolls memory back when the flush fails so a retry plans the same', () => {
    const session = droppedSession('回滚对局');
    const plan = planDroppedRestore([session], []);
    let stored: Session[] = [];
    let flushFails = true;
    const store = {
      flush: () => !flushFails,
      replaceSessions: (next: readonly Session[]) => {
        stored = [...next];
      },
      value: () => stored,
    };

    expect(restoreDroppedSessions(store, plan)).toBe(false);
    expect(stored).toEqual([]);

    flushFails = false;
    expect(restoreDroppedSessions(store, plan)).toBe(true);
    expect(stored).toEqual([session]);
  });
});

describe('rewriteDroppedSessions', () => {
  it('replaces the slot with the remaining sessions', () => {
    const storage = new FakeStorage();
    storage.setItem(storageKey(DROPPED_SESSIONS_STORAGE_NAME), '{}');
    const session = brokenSession();

    expect(rewriteDroppedSessions([session], storage)).toBe(true);
    expect(inspectDroppedSessions(storage)?.sessions).toEqual([session]);
  });

  it('clears the slot once nothing remains', () => {
    const storage = new FakeStorage();
    seedDropped(storage, [droppedSession('已恢复')]);

    expect(rewriteDroppedSessions([], storage)).toBe(true);
    expect(
      storage.getItem(storageKey(DROPPED_SESSIONS_STORAGE_NAME)),
    ).toBeNull();
  });
});
