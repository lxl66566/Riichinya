import * as v from 'valibot';
import { describe, expect, it, vi } from 'vitest';

import { YAKU_META } from '../core/yaku-catalog';
import { FakeStorage } from './fake-storage';
import { loadStored, saveStored, storageKey } from './persistence';
import {
  addEntries,
  addEntry,
  computeStandings,
  createSession,
  createSessionsStore,
  dealerSeatIndex,
  deleteEntry,
  DETAIL_YAKU_IDS,
  DROPPED_SESSIONS_STORAGE_NAME,
  type EntryKind,
  entryFailures,
  entryWriteFailures,
  mergeSessions,
  migrateSessions,
  newId,
  nextEntryCreatedAt,
  playerTotals,
  potBeforeEntry,
  rankPlayers,
  renamePlayer,
  renameSession,
  type Session,
  type SessionEntry,
  type SessionFailure,
  SessionError,
  sessionIssues,
  sessionPot,
  sessionSeatList,
  sessionsSchema,
  SESSIONS_STORAGE_NAME,
  updateEntry,
  updateSessionState,
  updateSessionTable,
  MAX_HONBA,
} from './sessions';

const CREATED_AT = 1_700_000_000_000;

/** Failures of an edit the store must reject. */
function rejection(run: () => void): readonly SessionFailure[] {
  try {
    run();
  } catch (caught) {
    if (caught instanceof SessionError) {
      return caught.failures;
    }
    throw caught;
  }
  throw new Error('expected a SessionError');
}

/** One declared riichi stick for `seat`. */
function riichiEntry(
  session: Session,
  seat: number,
  createdAt: number,
): SessionEntry {
  const deltas = session.players.map((_, index) =>
    index === seat ? -1000 : 0,
  );
  return seatEntry(session, 'riichi', deltas, createdAt, 1000);
}

/** Entry whose deltas follow seat order and move `potDelta` points in the pot. */
function seatEntry(
  session: Session,
  kind: EntryKind,
  deltas: readonly number[],
  createdAt: number,
  potDelta = 0,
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
    potDelta,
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

  it('refuses a player list that does not fill the rule table', () => {
    expect(() => yonmaSession(['甲', '乙'])).toThrow(SessionError);
    expect(() => yonmaSession(['甲', '乙', '丙'])).toThrow(SessionError);
    expect(() => yonmaSession(['甲', '乙', '丙', '丁', '戊'])).toThrow(
      SessionError,
    );
    expect(() =>
      createSession({
        name: '三麻',
        playerNames: ['甲', '乙', '丙', '丁'],
        rule: 'sanma',
      }),
    ).toThrow(SessionError);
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
    const full = yonmaSession();
    const session = { ...full, players: full.players.slice(0, 2) };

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
      potDelta: 0,
    };

    expect(() => addEntry(session, entry)).toThrow(SessionError);
    expect(entryFailures(session, entry)).toEqual([
      { code: 'unknownPlayers', entryId: 'entry-ghost', playerIds: ['ghost'] },
    ]);
  });

  it('rejects unbalanced hands and accepts unbalanced adjustments', () => {
    const session = yonmaSession();

    expect(() =>
      addEntry(
        session,
        seatEntry(session, 'hand', [8000, 0, 0, 0], CREATED_AT),
      ),
    ).toThrow(SessionError);
    expect(
      addEntry(
        session,
        seatEntry(session, 'adjust', [4000, 0, 0, 0], CREATED_AT),
      ).entries,
    ).toHaveLength(1);
  });

  it('reports an unbalanced hand as a non-zero sum failure', () => {
    const session = yonmaSession();
    const entry = seatEntry(session, 'hand', [8000, 0, 0, 0], CREATED_AT);

    expect(entryFailures(session, entry)).toEqual([
      { code: 'nonZeroSum', entryId: entry.id, sum: 8000 },
    ]);
  });

  it('replays the pot in sorted order when entries arrive unsorted', () => {
    const session = yonmaSession();
    const hand = seatEntry(
      session,
      'hand',
      [0, 1900, -900, 0],
      CREATED_AT + 2,
      -1000,
    );
    const declared = riichiEntry(session, 0, CREATED_AT + 1);

    expect(sessionIssues({ ...session, entries: [hand, declared] })).toEqual(
      [],
    );
    const replayed = addEntries(session, [hand, declared]);
    expect(replayed.entries.map(entry => entry.kind)).toEqual([
      'riichi',
      'hand',
    ]);
    expect(potBeforeEntry(replayed, replayed.entries[1])).toBe(1000);
  });

  it('excludes entries that share an id from each other pot replay', () => {
    const session = yonmaSession();
    const declared = riichiEntry(session, 0, CREATED_AT + 1);
    const first = {
      ...seatEntry(session, 'hand', [0, 1900, -900, 0], CREATED_AT + 2, -1000),
      id: 'shared-hand',
    };
    const second = { ...first, createdAt: CREATED_AT + 3 };

    expect(
      sessionIssues({ ...session, entries: [declared, first, second] }),
    ).toEqual([`session ${session.id} repeats entry id ${first.id}`]);
  });

  it('sorts entries by createdAt and breaks ties by id', () => {
    const session = yonmaSession();
    const later = seatEntry(
      session,
      'draw',
      [1500, -1500, 0, 0],
      CREATED_AT + 20,
    );
    const earlier = {
      ...seatEntry(session, 'draw', [1000, -1000, 0, 0], CREATED_AT + 10),
      id: 'entry-a',
    };
    const tied = {
      ...seatEntry(session, 'draw', [500, -500, 0, 0], CREATED_AT + 10),
      id: 'entry-b',
    };

    // Insertion order opposes the id order, so the tiebreak is what sorts them.
    const withEntries = addEntry(
      addEntry(addEntry(session, later), tied),
      earlier,
    );
    expect(withEntries.entries.map(entry => entry.id)).toEqual([
      earlier.id,
      tied.id,
      later.id,
    ]);
    expect(sessionIssues(withEntries)).toEqual([]);
  });

  it('normalizes imported entries into replay order', () => {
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
    const store = createSessionsStore(new FakeStorage());

    store.replaceSessions([{ ...session, entries: [later, earlier] }]);
    expect(store.value()[0]?.entries.map(entry => entry.id)).toEqual([
      earlier.id,
      later.id,
    ]);
  });

  it('timestamps new entries strictly after existing ones', () => {
    const session = yonmaSession();
    const future = Date.now() + 10_000;
    const entry = seatEntry(session, 'draw', [1000, -1000, 0, 0], future);

    expect(nextEntryCreatedAt({ ...session, entries: [entry] })).toBe(
      future + 1,
    );
  });
});

describe('riichi pot', () => {
  it('derives the pot from the entries and settles it zero-sum', () => {
    const session = yonmaSession();
    const declared = addEntry(
      addEntry(session, riichiEntry(session, 0, CREATED_AT + 1)),
      riichiEntry(session, 1, CREATED_AT + 2),
    );
    expect(sessionPot(declared)).toBe(2000);

    // Child ron 3900 plus the two sticks: the winner collects 5900.
    const won = addEntry(
      declared,
      seatEntry(session, 'hand', [0, 5900, -3900, 0], CREATED_AT + 3, -2000),
    );

    expect(sessionPot(won)).toBe(0);
    const totals = playerTotals(won);
    expect(session.players.map(player => totals[player.id])).toEqual([
      24000, 29900, 21100, 25000,
    ]);
    expect(sessionIssues(won)).toEqual([]);
  });

  it('adds a batch of riichi sticks and the hand atomically', () => {
    const session = yonmaSession();
    const batch = [
      riichiEntry(session, 1, CREATED_AT + 1),
      seatEntry(session, 'hand', [0, 2000, -1000, 0], CREATED_AT + 2, -1000),
    ];
    const added = addEntries(session, batch);

    expect(sessionPot(added)).toBe(0);
    expect(sessionIssues(added)).toEqual([]);
    expect(added.entries.map(entry => entry.kind)).toEqual(['riichi', 'hand']);
    // A failing hand rejects the whole batch, leaving the riichi out too.
    expect(() =>
      addEntries(session, [
        riichiEntry(session, 1, CREATED_AT + 1),
        seatEntry(session, 'hand', [0, 3000, -1000, 0], CREATED_AT + 2, -2000),
      ]),
    ).toThrow(SessionError);
  });

  it('rejects a hand that takes more than the pot holds', () => {
    const session = yonmaSession();
    const declared = addEntry(session, riichiEntry(session, 0, CREATED_AT + 1));
    const overdraw = seatEntry(
      session,
      'hand',
      [0, 4900, -2900, 0],
      CREATED_AT + 2,
      -2000,
    );

    expect(() => addEntry(declared, overdraw)).toThrow(
      /takes 2000 from a pot of 1000/,
    );
    expect(entryFailures(declared, overdraw)).toEqual([
      { amount: 2000, code: 'potUnderflow', entryId: overdraw.id, pot: 1000 },
    ]);
    expect(
      sessionIssues({ ...declared, entries: [overdraw] }).join(),
    ).toContain('takes 2000 from a pot of 0');
  });

  it('keeps a riichi that a later hand already took out of the pot', () => {
    const session = yonmaSession();
    const declared = addEntry(session, riichiEntry(session, 0, CREATED_AT + 1));
    const won = addEntry(
      declared,
      seatEntry(session, 'hand', [0, 1900, -900, 0], CREATED_AT + 2, -1000),
    );

    expect(() => deleteEntry(won, won.entries[0]?.id ?? '')).toThrow(
      /takes 1000 from a pot of 0/,
    );
  });

  it('loads an entry stored before the pot as an empty pot', () => {
    const session = yonmaSession();
    const withEntry = addEntry(
      session,
      seatEntry(session, 'hand', [1000, -1000, 0, 0], CREATED_AT + 1),
    );
    const legacy = {
      ...withEntry,
      entries: withEntry.entries.map(entry => ({
        createdAt: entry.createdAt,
        deltas: entry.deltas,
        id: entry.id,
        kind: entry.kind,
        label: entry.label,
      })),
    };

    const parsed = v.parse(sessionsSchema, [legacy]);
    expect(parsed[0]?.entries[0]?.potDelta).toBe(0);
    expect(sessionIssues(parsed[0] ?? session)).toEqual([]);
  });

  it('round-trips a hand entry detail through the schema', () => {
    const session = yonmaSession();
    const entry = seatEntry(
      session,
      'hand',
      [1000, -1000, 0, 0],
      CREATED_AT + 1,
    );
    const withDetail: SessionEntry = {
      ...entry,
      detail: {
        fu: 40,
        han: 1,
        honba: 0,
        points: 1300,
        roundWind: 'east',
        source: 'calculator',
        winMethod: 'ron',
        yaku: ['riichi'],
      },
    };

    const parsed = v.parse(sessionsSchema, [
      { ...session, entries: [withDetail] },
    ]);
    expect(parsed[0]?.entries[0]?.detail).toEqual(withDetail.detail);
  });

  it('round-trips an optional round number on a calculator hand detail', () => {
    const session = yonmaSession();
    const entry = seatEntry(
      session,
      'hand',
      [1000, -1000, 0, 0],
      CREATED_AT + 1,
    );
    const detail = {
      fu: 40,
      han: 1,
      honba: 0,
      points: 1300,
      roundNumber: 2,
      roundWind: 'east' as const,
      source: 'calculator' as const,
      winMethod: 'ron' as const,
      yaku: ['riichi' as const],
    };

    const parsed = v.parse(sessionsSchema, [
      { ...session, entries: [{ ...entry, detail }] },
    ]);
    expect(parsed[0]?.entries[0]?.detail).toEqual(detail);
  });

  it('accepts a stored detail for every yaku the catalog knows', () => {
    expect([...DETAIL_YAKU_IDS].toSorted()).toEqual(
      Object.keys(YAKU_META).toSorted(),
    );
  });

  it('accepts a quick detail with both fu and han or with neither', () => {
    const session = yonmaSession();
    const entry = seatEntry(
      session,
      'hand',
      [1000, -1000, 0, 0],
      CREATED_AT + 1,
    );
    const withBoth: SessionEntry = {
      ...entry,
      detail: {
        fu: 30,
        han: 3,
        honba: 0,
        roundText: '東1局',
        source: 'quick',
        winMethod: 'ron',
        winnerIsDealer: false,
      },
    };
    const withNeither: SessionEntry = {
      ...entry,
      detail: {
        honba: 0,
        roundText: '東1局',
        source: 'quick',
        winMethod: 'ron',
        winnerIsDealer: false,
      },
    };

    expect(
      v.safeParse(sessionsSchema, [{ ...session, entries: [withBoth] }])
        .success,
    ).toBe(true);
    expect(
      v.safeParse(sessionsSchema, [{ ...session, entries: [withNeither] }])
        .success,
    ).toBe(true);
  });

  it('rejects a quick detail that carries only fu or only han', () => {
    const session = yonmaSession();
    const entry = seatEntry(
      session,
      'hand',
      [1000, -1000, 0, 0],
      CREATED_AT + 1,
    );
    const fuOnly: SessionEntry = {
      ...entry,
      detail: {
        fu: 30,
        honba: 0,
        roundText: '東1局',
        source: 'quick',
        winMethod: 'ron',
        winnerIsDealer: false,
      },
    };
    const hanOnly: SessionEntry = {
      ...entry,
      detail: {
        han: 3,
        honba: 0,
        roundText: '東1局',
        source: 'quick',
        winMethod: 'ron',
        winnerIsDealer: false,
      },
    };

    expect(
      v.safeParse(sessionsSchema, [{ ...session, entries: [fuOnly] }]).success,
    ).toBe(false);
    expect(
      v.safeParse(sessionsSchema, [{ ...session, entries: [hanOnly] }]).success,
    ).toBe(false);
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
    const withEntries = addEntry(addEntry(session, first), second);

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

  it('renames an existing player and rejects unknown ids and duplicate names', () => {
    const session = yonmaSession();
    const playerId = session.players[2]?.id ?? '';
    const renamed = renamePlayer(session, playerId, '丙改');

    expect(renamed.players[2]?.name).toBe('丙改');
    expect(() => renamePlayer(session, 'ghost', '无')).toThrow(SessionError);
    expect(rejection(() => renamePlayer(session, playerId, '甲'))).toEqual([
      { code: 'playerNameDuplicate', name: '甲' },
    ]);
    // The player's own current name is not a duplicate.
    expect(renamePlayer(session, playerId, '丙').players[2]?.name).toBe('丙');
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
    expect(() => deleteEntry(withEntries, 'ghost')).toThrow(SessionError);
  });
});

describe('table settings', () => {
  it('corrects the preset of a table that already has entries', () => {
    const session = yonmaSession();
    const withEntry = addEntry(
      session,
      seatEntry(session, 'draw', [3000, 3000, -3000, -3000], CREATED_AT + 1),
    );

    const updated = updateSessionTable(withEntry, {
      returnScore: 30000,
      uma: [15, 10, -10, -15],
    });

    expect(updated.uma).toEqual([15, 10, -10, -15]);
    expect(updated.returnScore).toBe(30000);
    expect(updated.startScore).toBe(withEntry.startScore);
    expect(updated.entries).toEqual(withEntry.entries);
    expect(session.uma).toEqual([15, 5, -5, -15]);
    expect(sessionIssues(updated)).toEqual([]);
  });

  it('refuses uma and score fields the table cannot store', () => {
    const session = yonmaSession();

    expect(
      rejection(() => updateSessionTable(session, { uma: [15, 0, -15] })),
    ).toEqual([{ code: 'umaCount', count: 3, expected: 4 }]);
    expect(
      rejection(() => updateSessionTable(session, { startScore: 25000.5 })),
    ).toContainEqual(expect.objectContaining({ code: 'invalidSession' }));
  });

  it('refuses a rule switch whose seats the log does not fit', () => {
    const session = yonmaSession();
    const withEntry = addEntry(
      session,
      seatEntry(session, 'draw', [1000, -1000, 0, 0], CREATED_AT + 1),
    );

    expect(
      rejection(() =>
        updateSessionTable(withEntry, { rule: 'sanma', uma: [15, 0, -15] }),
      ),
    ).toEqual([{ code: 'ruleSeats', count: 4, expected: 3 }]);
    expect(withEntry.rule).toBe('yonma');
  });

  it('switches the rule of an empty table and keeps the seats it deals in', () => {
    const switched = updateSessionTable(yonmaSession(), {
      rule: 'sanma',
      uma: [15, 0, -15],
    });

    expect(switched.rule).toBe('sanma');
    expect(switched.players).toHaveLength(3);
    expect(sessionIssues(switched)).toEqual([]);
  });

  it('persists a corrected table through the store', () => {
    const storage = new FakeStorage();
    const store = createSessionsStore(storage);
    const session = yonmaSession();
    store.addSession(session);
    store.updateSessionTable(session.id, { uma: [20, 10, -10, -20] });
    store.flush();

    const reloaded = loadStored(SESSIONS_STORAGE_NAME, sessionsSchema, [], {
      storage,
    });
    expect(reloaded[0]?.uma).toEqual([20, 10, -10, -20]);
    expect(() => {
      store.updateSessionTable('ghost', { uma: [15, 5, -5, -15] });
    }).toThrow(SessionError);
    store.dispose();
  });
});

describe('stored sessions', () => {
  it('ignores stored JSON that does not match the schema', () => {
    const storage = new FakeStorage();
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    storage.setItem(
      `riichinya:${SESSIONS_STORAGE_NAME}:v1`,
      JSON.stringify({ data: [{ id: 1 }], version: 1 }),
    );

    expect(
      loadStored(SESSIONS_STORAGE_NAME, sessionsSchema, [], { storage }),
    ).toEqual([]);
    vi.restoreAllMocks();
  });

  it('sorts stored entries into replay order when loading', () => {
    const storage = new FakeStorage();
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
    storage.setItem(
      storageKey(SESSIONS_STORAGE_NAME),
      JSON.stringify({
        data: [{ ...session, entries: [later, earlier] }],
        version: 1,
      }),
    );

    const loaded = loadStored(SESSIONS_STORAGE_NAME, sessionsSchema, [], {
      storage,
    });
    expect(loaded[0]?.entries.map(entry => entry.id)).toEqual([
      earlier.id,
      later.id,
    ]);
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
    }).toThrow(SessionError);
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
          potDelta: 0,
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
    expect(warn.mock.calls[0]?.[0]).toContain(
      `riichinya:${DROPPED_SESSIONS_STORAGE_NAME}:v1`,
    );

    // The dropped payload stays readable while the active list holds only valid rows.
    const backup = loadStored(
      DROPPED_SESSIONS_STORAGE_NAME,
      sessionsSchema,
      [],
      { storage },
    );
    expect(backup.map(session => session.id)).toEqual([dangling.id]);

    store.flush();
    const stored = loadStored(SESSIONS_STORAGE_NAME, sessionsSchema, [], {
      storage,
    });
    expect(stored.map(session => session.id)).toEqual([valid.id]);
    store.dispose();
    vi.restoreAllMocks();
  });

  it('flags repeated entry ids, which id-addressed edits would hit together', () => {
    const session = yonmaSession();
    const first = seatEntry(
      session,
      'draw',
      [1000, -1000, 0, 0],
      CREATED_AT + 10,
    );
    const repeated: SessionEntry = {
      ...seatEntry(session, 'draw', [500, -500, 0, 0], CREATED_AT + 20),
      id: first.id,
    };

    expect(sessionIssues({ ...session, entries: [first, repeated] })).toEqual([
      `session ${session.id} repeats entry id ${first.id}`,
    ]);
  });

  it('drops a stored session that repeats an id already kept', () => {
    const storage = new FakeStorage();
    const original = yonmaSession();
    const repeated: Session = { ...yonmaSession(), id: original.id };
    saveStored(SESSIONS_STORAGE_NAME, sessionsSchema, [original, repeated], {
      storage,
    });
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    const store = createSessionsStore(storage);
    expect(store.value().map(session => session.id)).toEqual([original.id]);
    const backup = loadStored(
      DROPPED_SESSIONS_STORAGE_NAME,
      sessionsSchema,
      [],
      { storage },
    );
    expect(backup.map(session => session.id)).toEqual([repeated.id]);

    store.dispose();
    vi.restoreAllMocks();
  });

  it('backs up an unloadable stored payload before the first write overwrites it', () => {
    const storage = new FakeStorage();
    const raw = JSON.stringify({ data: [{ id: 1 }], version: 1 });
    storage.setItem(storageKey(SESSIONS_STORAGE_NAME), raw);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    const store = createSessionsStore(storage);
    expect(store.value()).toEqual([]);
    expect(storage.getItem(storageKey(DROPPED_SESSIONS_STORAGE_NAME))).toBe(
      raw,
    );

    // The first mutation overwrites the sessions key; the raw copy survives.
    store.addSession(yonmaSession());
    store.flush();
    expect(storage.getItem(storageKey(SESSIONS_STORAGE_NAME))).not.toBe(raw);
    expect(storage.getItem(storageKey(DROPPED_SESSIONS_STORAGE_NAME))).toBe(
      raw,
    );

    store.dispose();
    vi.restoreAllMocks();
  });

  it('rejects a session that fails sessionIssues instead of persisting it', () => {
    const storage = new FakeStorage();
    const store = createSessionsStore(storage);
    const invalid: Session = { ...yonmaSession(), uma: [15, 5, -5] };

    expect(() => {
      store.addSession(invalid);
    }).toThrow(SessionError);
    expect(store.value()).toEqual([]);
    store.flush();
    expect(
      loadStored(SESSIONS_STORAGE_NAME, sessionsSchema, [], { storage }),
    ).toEqual([]);

    store.dispose();
  });

  it('rejects a session whose id is already stored', () => {
    const storage = new FakeStorage();
    const store = createSessionsStore(storage);
    const session = yonmaSession();
    store.addSession(session);

    expect(() => {
      store.addSession(session);
    }).toThrow(SessionError);
    expect(store.value()).toHaveLength(1);

    store.dispose();
  });

  it('rejects an entry whose id repeats one already stored', () => {
    const storage = new FakeStorage();
    const store = createSessionsStore(storage);
    const session = yonmaSession();
    store.addSession(session);
    const entry = seatEntry(
      session,
      'draw',
      [1000, -1000, 0, 0],
      CREATED_AT + 1,
    );

    store.addEntry(session.id, entry);
    expect(() => {
      store.addEntry(session.id, { ...entry, createdAt: CREATED_AT + 2 });
    }).toThrow(SessionError);
    expect(store.value()[0]?.entries).toHaveLength(1);

    store.dispose();
  });

  it('rejects a store write whose fields fail the schema', () => {
    const storage = new FakeStorage();
    const store = createSessionsStore(storage);
    const fractional: Session = { ...yonmaSession(), startScore: 25000.5 };

    expect(() => {
      store.addSession(fractional);
    }).toThrow(SessionError);
    expect(() => {
      store.replaceSessions([fractional]);
    }).toThrow(SessionError);
    expect(store.value()).toEqual([]);
    store.flush();
    expect(
      loadStored(SESSIONS_STORAGE_NAME, sessionsSchema, [], { storage }),
    ).toEqual([]);

    store.dispose();
  });

  it('rejects a replacement list that fails validation', () => {
    const storage = new FakeStorage();
    const store = createSessionsStore(storage);
    const session = yonmaSession();

    expect(() => {
      store.replaceSessions([session, { ...session, uma: [] }]);
    }).toThrow(SessionError);
    expect(() => {
      store.replaceSessions([session, session]);
    }).toThrow(SessionError);
    expect(store.value()).toEqual([]);

    store.dispose();
  });

  it('refuses score fields that are not safe integers', () => {
    const session = yonmaSession();

    expect(
      v.safeParse(sessionsSchema, [
        { ...session, startScore: Number.POSITIVE_INFINITY },
      ]).success,
    ).toBe(false);
    expect(
      v.safeParse(sessionsSchema, [{ ...session, returnScore: 25000.5 }])
        .success,
    ).toBe(false);
  });

  it('falls back to getRandomValues when randomUUID is unavailable', () => {
    let counter = 0;
    vi.stubGlobal('crypto', {
      getRandomValues: (array: Uint8Array): Uint8Array => {
        counter += 1;
        array.fill(counter);
        return array;
      },
    });
    const fallbackFirst = newId();
    const fallbackSecond = newId();
    vi.unstubAllGlobals();

    expect(fallbackFirst).toMatch(/^[0-9a-f]{32}$/);
    expect(fallbackSecond).toMatch(/^[0-9a-f]{32}$/);
    expect(fallbackFirst).not.toBe(fallbackSecond);
    expect(newId()).not.toBe(newId());
  });
});

describe('round state', () => {
  it('defaults a fresh table to the first player dealing east 1', () => {
    const session = yonmaSession();

    expect(session.dealerPlayerId).toBe(session.players[0]?.id);
    expect(session.roundWind).toBe('east');
    expect(session.roundNumber).toBe(1);
    expect(session.honba).toBe(0);
    expect(session.windCycle).toBe('east-south-west-north');
    expect(dealerSeatIndex(session)).toBe(0);
  });

  it('defaults a stored session without a wind cycle to the full ladder', () => {
    const stored = { ...yonmaSession(), windCycle: undefined };
    const parsed = v.parse(sessionsSchema, [stored]);

    expect(parsed[0]?.windCycle).toBe('east-south-west-north');
  });

  it('applies an addEntries round patch in the same store write', () => {
    const store = createSessionsStore(new FakeStorage());
    const session = yonmaSession();
    const child = session.players[1];
    if (!child) throw new Error('missing player');
    store.replaceSessions([session]);

    store.addEntries(
      session.id,
      [seatEntry(session, 'draw', [1000, -1000, 0, 0], CREATED_AT + 1)],
      { dealerPlayerId: child.id, honba: 0, roundNumber: 2 },
    );

    expect(store.value()[0]).toMatchObject({
      dealerPlayerId: child.id,
      honba: 0,
      roundNumber: 2,
    });
    expect(store.value()[0]?.entries).toHaveLength(1);
    store.dispose();
  });

  it('keeps entries unwritten when an addEntries round patch is invalid', () => {
    const store = createSessionsStore(new FakeStorage());
    const session = yonmaSession();
    store.replaceSessions([session]);

    expect(
      rejection(() => {
        store.addEntries(
          session.id,
          [seatEntry(session, 'draw', [1000, -1000, 0, 0], CREATED_AT + 1)],
          { honba: MAX_HONBA + 1 },
        );
      }),
    ).toEqual([{ code: 'honbaInvalid', count: MAX_HONBA + 1 }]);
    expect(store.value()[0]?.entries).toEqual([]);
    expect(store.value()[0]?.honba).toBe(0);
    store.dispose();
  });

  it('rotates seat winds so the dealer is always east', () => {
    const session = yonmaSession();
    const dealer = session.players[2];
    if (!dealer) throw new Error('missing player');
    const rotated = updateSessionState(session, { dealerPlayerId: dealer.id });

    expect(
      sessionSeatList(rotated).map(item => [item.player.name, item.direction]),
    ).toEqual([
      ['甲', 'west'],
      ['乙', 'north'],
      ['丙', 'east'],
      ['丁', 'south'],
    ]);
  });

  it('rejects an unknown dealer and out-of-range round values', () => {
    const session = yonmaSession();

    expect(
      rejection(() => updateSessionState(session, { dealerPlayerId: 'x' })),
    ).toEqual([{ code: 'dealerNotFound', playerId: 'x' }]);
    expect(rejection(() => updateSessionState(session, { honba: -1 }))).toEqual(
      [{ code: 'honbaInvalid', count: -1 }],
    );
    expect(
      rejection(() => updateSessionState(session, { honba: MAX_HONBA + 1 })),
    ).toEqual([{ code: 'honbaInvalid', count: MAX_HONBA + 1 }]);
    expect(
      rejection(() => updateSessionState(session, { roundNumber: 0 })),
    ).toEqual([{ code: 'roundNumberInvalid', count: 0 }]);
    const sanma = createSession({
      createdAt: CREATED_AT,
      name: '三麻',
      playerNames: ['甲', '乙', '丙'],
      rule: 'sanma',
    });
    expect(
      rejection(() => updateSessionState(sanma, { roundWind: 'north' })),
    ).toEqual([{ code: 'roundWindInvalid' }]);
  });

  it('rejects a wind cycle the rule does not offer and winds outside the cycle', () => {
    const yonma = yonmaSession();
    const sanma = createSession({
      createdAt: CREATED_AT,
      name: '三麻',
      playerNames: ['甲', '乙', '丙'],
      rule: 'sanma',
    });

    expect(
      rejection(() =>
        updateSessionState(sanma, { windCycle: 'east-south-west-north' }),
      ),
    ).toEqual([{ code: 'windCycleInvalid' }]);
    expect(
      rejection(() =>
        updateSessionState(yonma, { roundWind: 'west', windCycle: 'east' }),
      ),
    ).toEqual([{ code: 'roundWindInvalid' }]);
  });

  it('applies a shortened wind cycle together with a matching wind', () => {
    const session = yonmaSession();

    const next = updateSessionState(session, {
      roundNumber: 2,
      roundWind: 'south',
      windCycle: 'east-south',
    });
    expect(next.windCycle).toBe('east-south');
    expect(next.roundWind).toBe('south');
    expect(next.roundNumber).toBe(2);
  });

  it('fills round defaults when loading a session stored before round state', () => {
    const legacy = {
      createdAt: CREATED_AT,
      entries: [],
      id: 'legacy',
      name: '旧对局',
      players: [
        { id: 'p0', name: '甲' },
        { id: 'p1', name: '乙' },
        { id: 'p2', name: '丙' },
        { id: 'p3', name: '丁' },
      ],
      returnScore: 25000,
      rule: 'yonma',
      startScore: 25000,
      uma: [15, 5, -5, -15],
    };
    const parsed = v.safeParse(sessionsSchema, [legacy]);

    expect(parsed.success).toBe(true);
    if (!parsed.success) {
      throw new Error('legacy session should load');
    }
    expect(parsed.output[0]).toMatchObject({
      dealerPlayerId: 'p0',
      honba: 0,
      roundNumber: 1,
      roundWind: 'east',
    });
  });

  it('rejects honba above the limit and clamps an oversized stored value', () => {
    const session = yonmaSession();
    const oversized = { ...session, honba: MAX_HONBA + 1 };

    expect(sessionIssues(oversized)).toEqual([
      `session ${session.id} has honba ${String(MAX_HONBA + 1)} outside 0..${String(MAX_HONBA)}`,
    ]);
    const parsed = v.safeParse(sessionsSchema, [oversized]);
    expect(parsed.success).toBe(true);
    if (!parsed.success) {
      throw new Error('oversized honba should clamp on load');
    }
    expect(parsed.output[0]?.honba).toBe(MAX_HONBA);
  });

  it('reorders seats while keeping the dealer attached to the player', () => {
    const session = yonmaSession();
    const dealer = session.players[0];
    if (!dealer) throw new Error('missing player');
    const order = session.players.map(player => player.id).toReversed();
    const reordered = updateSessionTable(session, { playerOrder: order });

    expect(reordered.players.map(player => player.name)).toEqual([
      '丁',
      '丙',
      '乙',
      '甲',
    ]);
    expect(reordered.dealerPlayerId).toBe(dealer.id);
    expect(dealerSeatIndex(reordered)).toBe(3);
    expect(
      rejection(() =>
        updateSessionTable(session, {
          playerOrder: session.players.slice(1).map(player => player.id),
        }),
      ),
    ).toEqual([{ code: 'playerOrderInvalid' }]);
  });

  it('moves the dealer to a remaining seat when a rule switch drops seats', () => {
    const session = yonmaSession();
    const last = session.players[3];
    if (!last) throw new Error('missing player');
    const switched = updateSessionTable(
      updateSessionState(session, { dealerPlayerId: last.id }),
      { rule: 'sanma', uma: [15, 0, -15] },
    );

    expect(switched.players).toHaveLength(3);
    expect(switched.players.some(p => p.id === switched.dealerPlayerId)).toBe(
      true,
    );
    expect(sessionIssues(switched)).toEqual([]);
  });

  it('refuses a rule switch on an empty table that lacks seats', () => {
    const sanma = createSession({
      createdAt: CREATED_AT,
      name: '三麻',
      playerNames: ['甲', '乙', '丙'],
      rule: 'sanma',
    });

    expect(
      rejection(() =>
        updateSessionTable(sanma, { rule: 'yonma', uma: [15, 5, -5, -15] }),
      ),
    ).toEqual([{ code: 'ruleSeats', count: 3, expected: 4 }]);
  });

  it('refuses a new session with the wrong number of seats', () => {
    const store = createSessionsStore(new FakeStorage());
    const full = yonmaSession();
    const incomplete = { ...full, players: full.players.slice(0, 3) };

    expect(
      rejection(() => {
        store.addSession(incomplete);
      }),
    ).toEqual([{ code: 'playerCount', count: 3, expected: 4 }]);
    expect(store.value()).toEqual([]);
    store.dispose();
  });
});

describe('entry write invariants', () => {
  it('requires a hand to take the whole pot', () => {
    const session = yonmaSession();
    const declared = addEntry(session, riichiEntry(session, 0, CREATED_AT + 1));
    const partial = seatEntry(
      declared,
      'hand',
      [500, 0, 0, 0],
      CREATED_AT + 2,
      -500,
    );

    expect(rejection(() => addEntry(declared, partial))).toEqual([
      { amount: 500, code: 'potLeftover', entryId: partial.id, pot: 1000 },
    ]);
    expect(
      entryWriteFailures(
        { deltas: {}, id: 'preview', kind: 'hand', potDelta: -1000 },
        2000,
      ),
    ).toEqual([
      { amount: 1000, code: 'potLeftover', entryId: 'preview', pot: 2000 },
    ]);

    const whole = seatEntry(
      declared,
      'hand',
      [1000, 0, 0, 0],
      CREATED_AT + 2,
      -1000,
    );
    expect(sessionPot(addEntry(declared, whole))).toBe(0);
  });

  it('keeps draws away from the pot', () => {
    const session = yonmaSession();
    const drawing = seatEntry(
      session,
      'draw',
      [-1000, 0, 0, 0],
      CREATED_AT + 1,
      1000,
    );

    expect(rejection(() => addEntry(session, drawing))).toEqual([
      { code: 'drawPotNonZero', entryId: drawing.id, potDelta: 1000 },
    ]);
  });

  it('accepts one declarer moving several sticks into the pot', () => {
    const session = yonmaSession();
    const entry = seatEntry(
      session,
      'riichi',
      [-2000, 0, 0, 0],
      CREATED_AT + 1,
      2000,
    );

    expect(sessionPot(addEntry(session, entry))).toBe(2000);
  });

  it('rejects riichi entries that break the stick invariants', () => {
    const session = yonmaSession();
    const odd = seatEntry(
      session,
      'riichi',
      [-500, 0, 0, 0],
      CREATED_AT + 1,
      500,
    );
    const twoPayers = seatEntry(
      session,
      'riichi',
      [-1000, -1000, 0, 0],
      CREATED_AT + 2,
      2000,
    );

    expect(rejection(() => addEntry(session, odd))).toContainEqual({
      code: 'riichiEntryInvalid',
      entryId: odd.id,
    });
    expect(rejection(() => addEntry(session, twoPayers))).toContainEqual({
      code: 'riichiEntryInvalid',
      entryId: twoPayers.id,
    });
  });

  it('keeps stored sessions across the next storage version', () => {
    const storage = new FakeStorage();
    const session = yonmaSession();
    saveStored(SESSIONS_STORAGE_NAME, sessionsSchema, [session], { storage });

    const loaded = loadStored(SESSIONS_STORAGE_NAME, sessionsSchema, [], {
      migrate: migrateSessions,
      storage,
      version: 2,
    });

    expect(loaded.map(item => item.id)).toEqual([session.id]);
    // Envelope version 0 never shipped session payloads.
    expect(migrateSessions({}, 0)).toBeUndefined();
  });

  it('keeps legacy entries loadable and accepts new entries beside them', () => {
    const session = yonmaSession();
    const legacySession = {
      ...session,
      entries: [
        seatEntry(session, 'riichi', [-500, 0, 0, 0], CREATED_AT + 1, 500),
      ],
    };
    expect(sessionIssues(legacySession)).toEqual([]);

    const added = addEntry(
      legacySession,
      riichiEntry(session, 1, CREATED_AT + 2),
    );
    expect(added.entries).toHaveLength(2);

    const storage = new FakeStorage();
    saveStored(SESSIONS_STORAGE_NAME, sessionsSchema, [legacySession], {
      storage,
    });
    const store = createSessionsStore(storage);
    expect(store.value().map(item => item.id)).toEqual([session.id]);
    store.dispose();
  });
});

describe('entry lookup helpers', () => {
  it('replays the pot before an edited entry', () => {
    const session = yonmaSession();
    const first = addEntry(session, riichiEntry(session, 0, CREATED_AT + 1));
    const hand = seatEntry(
      first,
      'hand',
      [1000, 0, 0, 0],
      CREATED_AT + 2,
      -1000,
    );
    const withHand = addEntry(first, hand);
    const later = addEntry(withHand, riichiEntry(session, 1, CREATED_AT + 3));

    expect(sessionPot(later)).toBe(1000);
    const storedHand = later.entries.find(entry => entry.id === hand.id);
    expect(potBeforeEntry(later, storedHand)).toBe(1000);
    expect(potBeforeEntry(later, undefined)).toBe(1000);
  });
});

describe('store write boundary', () => {
  it('rejects schema-invalid edits without touching the signal', () => {
    const storage = new FakeStorage();
    const store = createSessionsStore(storage);
    const session = yonmaSession();
    store.addSession(session);
    const entry = seatEntry(
      session,
      'draw',
      [1000, -1000, 0, 0],
      CREATED_AT + 1,
    );
    store.addEntry(session.id, entry);

    expect(
      rejection(() => {
        store.updateEntry(session.id, entry.id, {
          createdAt: CREATED_AT + 1.5,
        });
      }),
    ).toContainEqual(expect.objectContaining({ code: 'invalidSession' }));
    expect(
      rejection(() => {
        store.addEntry(session.id, {
          ...entry,
          createdAt: CREATED_AT + 2.5,
          id: 'entry-fractional',
        });
      }),
    ).toContainEqual(expect.objectContaining({ code: 'invalidSession' }));
    expect(
      rejection(() => {
        store.updateEntry(session.id, entry.id, {
          detail: {
            fu: 30,
            honba: 0,
            roundText: '',
            source: 'quick',
            winMethod: 'ron',
            winnerIsDealer: false,
          },
        });
      }),
    ).toContainEqual(expect.objectContaining({ code: 'invalidSession' }));
    expect(store.value()[0]?.entries[0]?.createdAt).toBe(CREATED_AT + 1);
    expect(store.flush()).toBe(true);
    store.dispose();
  });

  it('round-trips structured riichi and adjust details through the schema', () => {
    const session = yonmaSession();
    const riichi: SessionEntry = {
      ...riichiEntry(session, 0, CREATED_AT + 1),
      detail: { declarerPlayerId: session.players[0]?.id, source: 'riichi' },
    };
    const adjust: SessionEntry = {
      createdAt: CREATED_AT + 2,
      deltas: { [session.players[1]?.id ?? '']: 500 },
      detail: { playerId: session.players[1]?.id, source: 'adjust' },
      id: 'entry-adjust',
      kind: 'adjust',
      label: '修正 · 乙',
      potDelta: 0,
    };

    const parsed = v.parse(sessionsSchema, [
      { ...session, entries: [riichi, adjust] },
    ]);
    expect(parsed[0]?.entries[0]?.detail).toEqual(riichi.detail);
    expect(parsed[0]?.entries[1]?.detail).toEqual(adjust.detail);
  });
});

describe('cross-tab sync', () => {
  it('merges sessions and entries by id', () => {
    const session = yonmaSession();
    const local = {
      ...session,
      entries: [
        seatEntry(session, 'draw', [1000, -1000, 0, 0], CREATED_AT + 1),
      ],
    };
    const remote = {
      ...session,
      entries: [
        seatEntry(session, 'draw', [2000, -2000, 0, 0], CREATED_AT + 2),
      ],
    };
    const localOnly = yonmaSession();
    const remoteOnly = yonmaSession();

    const merged = mergeSessions([local, localOnly], [remote, remoteOnly]);
    expect(merged.map(item => item.id)).toEqual([
      session.id,
      localOnly.id,
      remoteOnly.id,
    ]);
    expect(merged[0]?.entries).toHaveLength(2);
  });

  it('merges an external tab write into pending local edits', () => {
    const storage = new FakeStorage();
    const events = new EventTarget();
    const session = yonmaSession();
    saveStored(SESSIONS_STORAGE_NAME, sessionsSchema, [session], { storage });
    const store = createSessionsStore(storage, events);
    const localEntry = seatEntry(
      session,
      'draw',
      [1000, -1000, 0, 0],
      CREATED_AT + 1,
    );
    store.addEntry(session.id, localEntry);

    const remoteEntry = seatEntry(
      session,
      'draw',
      [2000, -2000, 0, 0],
      CREATED_AT + 2,
    );
    const remoteSession = { ...session, entries: [remoteEntry] };
    saveStored(SESSIONS_STORAGE_NAME, sessionsSchema, [remoteSession], {
      storage,
    });
    events.dispatchEvent(
      Object.assign(new Event('storage'), {
        key: storageKey(SESSIONS_STORAGE_NAME),
      }),
    );

    const entryIds = store.value()[0]?.entries.map(entry => entry.id) ?? [];
    expect(entryIds.toSorted()).toEqual(
      [localEntry.id, remoteEntry.id].toSorted(),
    );
    expect(store.flush()).toBe(true);
    const stored = loadStored(SESSIONS_STORAGE_NAME, sessionsSchema, [], {
      storage,
    });
    expect(stored[0]?.entries).toHaveLength(2);
    store.dispose();
  });
});
