import { describe, expect, it, vi } from 'vitest';

import { FakeStorage } from './fake-storage';
import { loadStored, saveStored } from './persistence';
import {
  addEntry,
  computeStandings,
  createSession,
  createSessionsStore,
  deleteEntry,
  type EntryKind,
  entryIssues,
  playerTotals,
  rankPlayers,
  renamePlayer,
  renameSession,
  replaceEntries,
  type Session,
  type SessionEntry,
  sessionIssues,
  sessionsSchema,
  SESSIONS_STORAGE_NAME,
  updateEntry,
} from './sessions';

const CREATED_AT = 1_700_000_000_000;

/** Entry whose deltas follow seat order. */
function seatEntry(
  session: Session,
  kind: EntryKind,
  deltas: readonly number[],
  createdAt: number,
): SessionEntry {
  const byPlayer: Record<string, number> = {};
  session.players.forEach((player, seat) => {
    byPlayer[player.id] = deltas[seat] ?? 0;
  });
  return {
    createdAt,
    deltas: byPlayer,
    id: `entry-${String(createdAt)}`,
    kind,
    label: `${kind} ${String(createdAt)}`,
  };
}

function yonmaSession(playerNames = ['甲', '乙', '丙', '丁']): Session {
  return createSession({
    createdAt: CREATED_AT,
    name: '测试对局',
    playerNames,
    rule: 'yonma',
  });
}

describe('session presets', () => {
  it('applies the 雀魂 yonma preset', () => {
    const session = yonmaSession();

    expect(session.startScore).toBe(25000);
    expect(session.returnScore).toBe(25000);
    expect(session.uma).toEqual([15, 5, -5, -15]);
  });

  it('applies the 雀魂 sanma preset', () => {
    const session = createSession({
      name: '三麻',
      playerNames: ['甲', '乙', '丙'],
      rule: 'sanma',
    });

    expect(session.startScore).toBe(35000);
    expect(session.returnScore).toBe(35000);
    expect(session.uma).toEqual([15, 0, -15]);
  });

  it('allows an incomplete table but refuses fewer than two players', () => {
    expect(yonmaSession(['甲', '乙']).players).toHaveLength(2);
    expect(() => yonmaSession(['甲'])).toThrow(RangeError);
    expect(() => yonmaSession(['甲', '乙', '丙', '丁', '戊'])).toThrow(
      RangeError,
    );
  });
});

describe('totals and ranking', () => {
  it('starts every player at startScore and applies each delta', () => {
    const session = yonmaSession();
    const withEntries = addEntry(
      session,
      seatEntry(
        session,
        'hand',
        [39000, 77000, -58000, -58000],
        CREATED_AT + 1,
      ),
    );

    const totals = playerTotals(withEntries);
    expect(withEntries.players.map(player => totals[player.id])).toEqual([
      64000, 102000, -33000, -33000,
    ]);
  });

  it('ranks by total and breaks ties by seat order', () => {
    const session = yonmaSession();
    const withEntries = addEntry(
      session,
      seatEntry(session, 'draw', [3000, 3000, -3000, -3000], CREATED_AT + 1),
    );

    expect(rankPlayers(withEntries).map(row => [row.seat, row.rank])).toEqual([
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 4],
    ]);
  });

  it('keeps zero-sum rule in the uma/oka result', () => {
    const session = yonmaSession();
    const withEntries = addEntry(
      session,
      seatEntry(session, 'hand', [12000, 12000, -24000, 0], CREATED_AT + 1),
    );
    const result = computeStandings(withEntries);

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(result.standings.map(row => row.seat)).toEqual([0, 1, 3, 2]);
    expect(result.standings.map(row => row.uma)).toEqual([
      15000, 5000, -5000, -15000,
    ]);
    expect(result.standings.map(row => row.final)).toEqual([
      27000, 17000, -5000, -39000,
    ]);
    expect(result.standings.reduce((sum, row) => sum + row.final, 0)).toBe(0);
  });

  it('refuses to score a table that is not full', () => {
    const session = yonmaSession(['甲', '乙']);

    expect(computeStandings(session)).toEqual({
      error: 'yonma needs 4 players, got 2',
      ok: false,
    });
  });
});

describe('entry guards', () => {
  it('rejects deltas that reference unknown players', () => {
    const session = yonmaSession();
    const entry: SessionEntry = {
      createdAt: CREATED_AT + 1,
      deltas: { ghost: 1000 },
      id: 'entry-ghost',
      kind: 'adjust',
      label: '幽灵玩家',
    };

    expect(() => addEntry(session, entry)).toThrow(TypeError);
    expect(entryIssues(session, entry)).toHaveLength(1);
  });

  it('rejects unbalanced hands and accepts unbalanced adjustments', () => {
    const session = yonmaSession();

    expect(() =>
      addEntry(
        session,
        seatEntry(session, 'hand', [8000, 0, 0, 0], CREATED_AT),
      ),
    ).toThrow(TypeError);
    expect(
      addEntry(
        session,
        seatEntry(session, 'adjust', [4000, 0, 0, 0], CREATED_AT),
      ).entries,
    ).toHaveLength(1);
  });

  it('sorts entries by createdAt and keeps insertion order for ties', () => {
    const session = yonmaSession();
    const later = seatEntry(
      session,
      'draw',
      [1500, -1500, 0, 0],
      CREATED_AT + 20,
    );
    const earlier = seatEntry(
      session,
      'draw',
      [1000, -1000, 0, 0],
      CREATED_AT + 10,
    );
    const tied = seatEntry(session, 'draw', [500, -500, 0, 0], CREATED_AT + 10);

    const withEntries = addEntry(
      addEntry(addEntry(session, later), earlier),
      tied,
    );
    expect(withEntries.entries.map(entry => entry.id)).toEqual([
      earlier.id,
      tied.id,
      later.id,
    ]);
    expect(sessionIssues(withEntries)).toEqual([]);
  });
});

describe('session edits', () => {
  it('renames a session', () => {
    const session = yonmaSession();
    const renamed = renameSession(session, '改名');

    expect(session.name).toBe('测试对局');
    expect(renamed.name).toBe('改名');
    expect(renamed.id).toBe(session.id);
  });

  it('updates an entry and re-sorts when createdAt changes', () => {
    const session = yonmaSession();
    const first = seatEntry(
      session,
      'draw',
      [1000, -1000, 0, 0],
      CREATED_AT + 10,
    );
    const second = seatEntry(
      session,
      'draw',
      [2000, -2000, 0, 0],
      CREATED_AT + 20,
    );
    const withEntries = replaceEntries(session, [first, second]);

    const updated = updateEntry(withEntries, second.id, {
      createdAt: CREATED_AT,
      label: '提前',
    });
    expect(updated.entries.map(entry => entry.id)).toEqual([
      second.id,
      first.id,
    ]);
    expect(updated.entries[0]?.label).toBe('提前');
  });

  it('renames an existing player and rejects unknown ids', () => {
    const session = yonmaSession();
    const playerId = session.players[2]?.id ?? '';
    const renamed = renamePlayer(session, playerId, '丙改');

    expect(renamed.players[2]?.name).toBe('丙改');
    expect(() => renamePlayer(session, 'ghost', '无')).toThrow(RangeError);
  });

  it('deletes an entry and rejects unknown ids', () => {
    const session = yonmaSession();
    const entry = seatEntry(
      session,
      'draw',
      [1000, -1000, 0, 0],
      CREATED_AT + 10,
    );
    const withEntries = addEntry(session, entry);

    expect(deleteEntry(withEntries, entry.id).entries).toEqual([]);
    expect(() => deleteEntry(withEntries, 'ghost')).toThrow(RangeError);
  });
});

describe('stored sessions', () => {
  it('ignores stored JSON that does not match the schema', () => {
    const storage = new FakeStorage();
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    storage.setItem(
      `mahjong-calc:${SESSIONS_STORAGE_NAME}:v1`,
      JSON.stringify({ data: [{ id: 1 }], version: 1 }),
    );

    expect(
      loadStored(SESSIONS_STORAGE_NAME, sessionsSchema, [], { storage }),
    ).toEqual([]);
    vi.restoreAllMocks();
  });

  it('persists mutations through the store and ignores crashes on unknown ids', () => {
    const storage = new FakeStorage();
    const store = createSessionsStore(storage);
    const session = yonmaSession();
    store.addSession(session);
    store.addEntry(
      session.id,
      seatEntry(
        session,
        'hand',
        [12000, -12000, 12000, -12000],
        CREATED_AT + 1,
      ),
    );
    store.renameSession(session.id, '已保存');
    store.flush();

    const reloaded = loadStored(SESSIONS_STORAGE_NAME, sessionsSchema, [], {
      storage,
    });
    expect(reloaded).toHaveLength(1);
    expect(reloaded[0]?.name).toBe('已保存');
    expect(reloaded[0]?.entries).toHaveLength(1);

    expect(() => {
      store.deleteSession('ghost');
    }).toThrow(RangeError);
    store.dispose();
  });

  it('rejects uma that does not cover the table of the rule', () => {
    const yonma = yonmaSession();
    expect(sessionIssues({ ...yonma, uma: yonma.uma.slice(0, 3) })).toEqual([
      `session ${yonma.id} has 3 uma slots, expected 4`,
    ]);

    const sanma = createSession({
      name: '三麻',
      playerNames: ['甲', '乙', '丙'],
      rule: 'sanma',
    });
    expect(sessionIssues({ ...sanma, uma: yonma.uma })).toEqual([
      `session ${sanma.id} has 4 uma slots, expected 3`,
    ]);
  });

  it('rejects more players than the rule deals in', () => {
    const sanma = createSession({
      name: '三麻',
      playerNames: ['甲', '乙', '丙'],
      rule: 'sanma',
    });
    const four = {
      ...sanma,
      players: [...sanma.players, { id: 'fourth', name: '丁' }],
    };

    expect(sessionIssues(four)).toEqual([`session ${sanma.id} has 4 players`]);
  });

  it('drops stored sessions whose entries reference unknown players', () => {
    const storage = new FakeStorage();
    const valid = yonmaSession();
    const dangling = yonmaSession();
    const broken: Session = {
      ...dangling,
      entries: [
        {
          createdAt: CREATED_AT + 1,
          deltas: { ghost: 1000 },
          id: 'entry-ghost',
          kind: 'hand',
          label: '幽灵玩家',
        },
      ],
    };
    saveStored(SESSIONS_STORAGE_NAME, sessionsSchema, [valid, broken], {
      storage,
    });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    const store = createSessionsStore(storage);
    expect(store.value().map(session => session.id)).toEqual([valid.id]);
    expect(warn).toHaveBeenCalledOnce();
    expect(warn.mock.calls[0]?.[0]).toContain(dangling.id);

    store.flush();
    const stored = loadStored(SESSIONS_STORAGE_NAME, sessionsSchema, [], {
      storage,
    });
    expect(stored.map(session => session.id)).toEqual([valid.id]);
    store.dispose();
    vi.restoreAllMocks();
  });
});
