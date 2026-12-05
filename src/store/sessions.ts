/**
 * Session scoring domain: immutable values plus a persisted Solid signal.
 *
 * Scores are handled in raw points. `Session.uma` is stored in 1000-point units
 * (`15` means +15000) so the presets read like the 雀魂 UI; the final score is
 * `total - returnScore + uma[rank - 1] * UMA_UNIT`. Riichi sticks are not a
 * player's score: they live in `SessionEntry.potDelta`, and for hands, draws and
 * riichi the player deltas plus that pot delta sum to zero.
 *
 * Edits that would break those invariants throw `SessionError`, whose `failures`
 * carry stable codes so the UI can explain them in Chinese.
 */
import * as v from 'valibot';

import { RIICHI_STICK_VALUE } from '../core/payments';
import type { RuleKind } from '../core/types';
import {
  createPersistentSignal,
  type PersistentSignal,
  saveStored,
  type StorageLike,
  type StorageOptions,
  storageKey,
} from './persistence';

/** Multiplier turning `Session.uma` entries into points. */
export const UMA_UNIT = 1000;
// Re-exported so the calculator pages keep one import site for table constants.
export { RIICHI_STICK_VALUE };

/** A session may be created before it has a full table. */
export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 4;

export type EntryKind = 'adjust' | 'draw' | 'hand' | 'riichi';

export interface RulePreset {
  returnScore: number;
  startScore: number;
  uma: readonly number[];
}

export interface Session {
  createdAt: number;
  entries: SessionEntry[];
  id: string;
  name: string;
  players: SessionPlayer[];
  returnScore: number;
  rule: RuleKind;
  startScore: number;
  /** Uma in 1000-point units, indexed by rank - 1. */
  uma: number[];
}

export interface SessionEntry {
  createdAt: number;
  /**
   * Final score change per player id. Hands, draws and riichi sum to 0 together
   * with `potDelta`; an adjustment corrects the table and may be unbalanced.
   */
  deltas: Record<string, number>;
  id: string;
  kind: EntryKind;
  label: string;
  /** Change applied to the riichi-stick pot, in points; a riichi is +1000. */
  potDelta: number;
}

export interface SessionPlayer {
  id: string;
  name: string;
}

/** 雀魂 presets for the two supported tables. */
export const RULE_PRESETS: Record<RuleKind, RulePreset> = {
  sanma: { returnScore: 35000, startScore: 35000, uma: [15, 0, -15] },
  yonma: { returnScore: 25000, startScore: 25000, uma: [15, 5, -5, -15] },
};

/** Players needed for the uma/oka ranking of each rule. */
export const RULE_PLAYER_COUNT: Record<RuleKind, number> = {
  sanma: 3,
  yonma: 4,
};

const playerSchema = v.object({ id: v.string(), name: v.string() });

// `potDelta` is optional with a default so data stored before the pot existed
// still loads as an empty pot.
const entrySchema = v.object({
  createdAt: v.number(),
  deltas: v.record(v.string(), v.number()),
  id: v.string(),
  kind: v.picklist(['adjust', 'draw', 'hand', 'riichi']),
  label: v.string(),
  potDelta: v.optional(v.number(), 0),
});

const sessionSchema = v.object({
  createdAt: v.number(),
  entries: v.array(entrySchema),
  id: v.string(),
  name: v.string(),
  players: v.array(playerSchema),
  returnScore: v.number(),
  rule: v.picklist(['sanma', 'yonma']),
  startScore: v.number(),
  uma: v.array(v.number()),
});

export const sessionsSchema = v.array(sessionSchema);

/** Storage key name of the diagnostic copy of sessions dropped at load. */
export const DROPPED_SESSIONS_STORAGE_NAME = 'sessions-dropped';

/** Storage key name of the session list. */
export const SESSIONS_STORAGE_NAME = 'sessions';

export interface CreateSessionInput {
  createdAt?: number;
  name: string;
  playerNames: readonly string[];
  rule: RuleKind;
}

export type EntryPatch = Partial<
  Pick<SessionEntry, 'createdAt' | 'deltas' | 'kind' | 'label' | 'potDelta'>
>;

export interface RankedTotal {
  playerId: string;
  playerName: string;
  rank: number;
  /** Seat order, used to break ties. */
  seat: number;
  total: number;
}

/** Rejection reason of a store edit; the codes are stable, the message is for logs. */
export type SessionFailure =
  | { amount: number; code: 'potUnderflow'; entryId: string; pot: number }
  | { code: 'entryNotFound'; entryId: string }
  | { code: 'nonZeroSum'; entryId: string; sum: number }
  | { code: 'playerCount'; count: number }
  | { code: 'playerNotFound'; playerId: string }
  | { code: 'sessionNotFound'; sessionId: string }
  | { code: 'uncoveredPlayers'; entryId: string }
  | { code: 'unknownPlayers'; entryId: string; playerIds: string[] };

export interface SessionsStore extends PersistentSignal<Session[]> {
  addEntry(sessionId: string, entry: SessionEntry): void;
  addSession(session: Session): void;
  deleteEntry(sessionId: string, entryId: string): void;
  deleteSession(sessionId: string): void;
  renamePlayer(sessionId: string, playerId: string, name: string): void;
  renameSession(sessionId: string, name: string): void;
  replaceEntries(sessionId: string, entries: readonly SessionEntry[]): void;
  /** Replaces the whole list; the import flow calls this after validation. */
  replaceSessions(sessions: readonly Session[]): void;
  updateEntry(sessionId: string, entryId: string, patch: EntryPatch): void;
}

export interface Standing extends RankedTotal {
  /** `total - returnScore + uma`. */
  final: number;
  uma: number;
}

export type StandingsResult =
  | { error: string; ok: false }
  | { ok: true; standings: Standing[] };

/** A rejected store edit: `failures` lets the UI translate without parsing text. */
export class SessionError extends Error {
  readonly failures: readonly SessionFailure[];

  constructor(failures: readonly SessionFailure[]) {
    super(failures.map(failureMessage).join('; '));
    this.failures = failures;
    this.name = 'SessionError';
  }
}

export function addEntry(session: Session, entry: SessionEntry): Session {
  const entries = [...session.entries, entry];
  assertValidEntries(session, entries);
  return { ...session, entries: sortEntries(entries) };
}

/** Final ranking with uma/oka applied; needs the full table for the rule. */
export function computeStandings(session: Session): StandingsResult {
  const expected = RULE_PLAYER_COUNT[session.rule];
  const actual = session.players.length;
  if (actual !== expected) {
    return {
      error: `${session.rule} needs ${String(expected)} players, got ${String(actual)}`,
      ok: false,
    };
  }
  const standings = rankPlayers(session).map(row => {
    const uma = (session.uma[row.rank - 1] ?? 0) * UMA_UNIT;
    return { ...row, final: row.total - session.returnScore + uma, uma };
  });
  return { ok: true, standings };
}

/** Builds a session with the rule preset applied and no entries yet. */
export function createSession(input: CreateSessionInput): Session {
  const count = input.playerNames.length;
  if (count < MIN_PLAYERS || count > MAX_PLAYERS) {
    throw new SessionError([{ code: 'playerCount', count }]);
  }
  const preset = RULE_PRESETS[input.rule];
  return {
    createdAt: input.createdAt ?? Date.now(),
    entries: [],
    id: newId(),
    name: input.name,
    players: input.playerNames.map(name => ({ id: newId(), name })),
    returnScore: preset.returnScore,
    rule: input.rule,
    startScore: preset.startScore,
    uma: [...preset.uma],
  };
}

export function createSessionsStore(storage?: StorageLike): SessionsStore {
  const persisted = createPersistentSignal(
    SESSIONS_STORAGE_NAME,
    sessionsSchema,
    [],
    { storage },
  );
  dropInvalidSessions(persisted, { storage });

  const update = (
    sessionId: string,
    updater: (session: Session) => Session,
  ): void => {
    persisted.set(previous => {
      const index = previous.findIndex(session => session.id === sessionId);
      const current = previous[index];
      if (!current) {
        throw new SessionError([{ code: 'sessionNotFound', sessionId }]);
      }
      const sessions = [...previous];
      sessions[index] = updater(current);
      return sessions;
    });
  };

  return {
    ...persisted,
    addEntry: (sessionId, entry) => {
      update(sessionId, session => addEntry(session, entry));
    },
    addSession: session => {
      persisted.set(previous => [...previous, session]);
    },
    deleteEntry: (sessionId, entryId) => {
      update(sessionId, session => deleteEntry(session, entryId));
    },
    deleteSession: sessionId => {
      persisted.set(previous => {
        const sessions = previous.filter(session => session.id !== sessionId);
        if (sessions.length === previous.length) {
          throw new SessionError([{ code: 'sessionNotFound', sessionId }]);
        }
        return sessions;
      });
    },
    renamePlayer: (sessionId, playerId, name) => {
      update(sessionId, session => renamePlayer(session, playerId, name));
    },
    renameSession: (sessionId, name) => {
      update(sessionId, session => renameSession(session, name));
    },
    replaceEntries: (sessionId, entries) => {
      update(sessionId, session => replaceEntries(session, entries));
    },
    replaceSessions: sessions => {
      persisted.set([...sessions]);
    },
    updateEntry: (sessionId, entryId, patch) => {
      update(sessionId, session => updateEntry(session, entryId, patch));
    },
  };
}

export function deleteEntry(session: Session, entryId: string): Session {
  const entries = session.entries.filter(entry => entry.id !== entryId);
  if (entries.length === session.entries.length) {
    throw new SessionError([{ code: 'entryNotFound', entryId }]);
  }
  // Deleting a riichi under a scored hand would leave the pot negative.
  assertValidEntries(session, entries);
  return { ...session, entries };
}

/** Problem list for one entry against its session; empty when consistent. */
export function entryFailures(
  session: Session,
  entry: SessionEntry,
): SessionFailure[] {
  return entryFailuresAgainst(session, entry, session.entries);
}

/** Running totals per player id, starting from `startScore`. */
export function playerTotals(session: Session): Record<string, number> {
  const totals: Record<string, number> = {};
  for (const player of session.players) {
    totals[player.id] = session.startScore;
  }
  for (const entry of session.entries) {
    for (const [playerId, delta] of Object.entries(entry.deltas)) {
      const current = totals[playerId];
      if (current === undefined) {
        continue;
      }
      totals[playerId] = current + delta;
    }
  }
  return totals;
}

/** Totals in rank order; equal totals keep seat order. */
export function rankPlayers(session: Session): RankedTotal[] {
  const totals = playerTotals(session);
  const rows = session.players.map((player, seat) => ({
    playerId: player.id,
    playerName: player.name,
    seat,
    total: totals[player.id] ?? session.startScore,
  }));
  rows.sort((a, b) => b.total - a.total || a.seat - b.seat);
  return rows.map((row, index) => ({ ...row, rank: index + 1 }));
}

export function renamePlayer(
  session: Session,
  playerId: string,
  name: string,
): Session {
  if (!session.players.some(player => player.id === playerId)) {
    throw new SessionError([{ code: 'playerNotFound', playerId }]);
  }
  return {
    ...session,
    players: session.players.map(player =>
      player.id === playerId ? { ...player, name } : player,
    ),
  };
}

export function renameSession(session: Session, name: string): Session {
  return { ...session, name };
}

/** Swaps the whole entry list, e.g. after an undo or an import. */
export function replaceEntries(
  session: Session,
  entries: readonly SessionEntry[],
): Session {
  assertValidEntries(session, entries);
  return { ...session, entries: sortEntries(entries) };
}

/** Problem list for a whole session; empty when consistent. */
export function sessionIssues(session: Session): string[] {
  const issues: string[] = [];
  const count = session.players.length;
  const expected = RULE_PLAYER_COUNT[session.rule];
  if (count < MIN_PLAYERS || count > expected) {
    issues.push(`session ${session.id} has ${String(count)} players`);
  }
  const ids = new Set<string>();
  for (const player of session.players) {
    if (ids.has(player.id)) {
      issues.push(`session ${session.id} repeats player id ${player.id}`);
    }
    ids.add(player.id);
  }
  // Uma is indexed by rank, so it covers the full table even when seats are empty.
  if (session.uma.length !== expected) {
    issues.push(
      `session ${session.id} has ${String(session.uma.length)} uma slots, expected ${String(expected)}`,
    );
  }
  for (const entry of session.entries) {
    issues.push(...entryFailures(session, entry).map(failureMessage));
  }
  return issues;
}

/** Points in the riichi-stick pot; validation keeps it non-negative. */
export function sessionPot(session: Session): number {
  return session.entries.reduce((total, entry) => total + entry.potDelta, 0);
}

export function updateEntry(
  session: Session,
  entryId: string,
  patch: EntryPatch,
): Session {
  const index = session.entries.findIndex(entry => entry.id === entryId);
  const current = session.entries[index];
  if (!current) {
    throw new SessionError([{ code: 'entryNotFound', entryId }]);
  }
  const next = { ...current, ...patch };
  const entries = [...session.entries];
  entries[index] = next;
  assertValidEntries(session, entries);
  return { ...session, entries: sortEntries(entries) };
}

/** Rejects the candidate list as a whole, so the pot is checked in replay order. */
function assertValidEntries(
  session: Session,
  entries: readonly SessionEntry[],
): void {
  const failures = entries.flatMap(entry =>
    entryFailuresAgainst(session, entry, entries),
  );
  if (failures.length > 0) {
    throw new SessionError(failures);
  }
}

/** Replay order of the pot: ascending `createdAt`, then id for same-time entries. */
function compareEntries(a: SessionEntry, b: SessionEntry): number {
  return a.createdAt - b.createdAt || a.id.localeCompare(b.id);
}

/**
 * Drops stored sessions that fail `sessionIssues`; their entries would silently
 * lose deltas of players the session no longer holds. The dropped payload is
 * copied to its own key before the active list is rewritten, so a user can
 * still recover it from storage.
 */
function dropInvalidSessions(
  persisted: PersistentSignal<Session[]>,
  options: StorageOptions,
): void {
  const loaded = persisted.value();
  const valid: Session[] = [];
  const dropped: Session[] = [];
  for (const session of loaded) {
    if (sessionIssues(session).length > 0) {
      dropped.push(session);
    } else {
      valid.push(session);
    }
  }
  if (dropped.length === 0) {
    return;
  }
  const backupKey = storageKey(DROPPED_SESSIONS_STORAGE_NAME);
  const backedUp = saveStored(
    DROPPED_SESSIONS_STORAGE_NAME,
    sessionsSchema,
    dropped,
    options,
  );
  console.warn(
    `[sessions] dropped ${String(dropped.length)} of ${String(loaded.length)} stored sessions: ${dropped.map(session => session.id).join(', ')}; ${backedUp ? `backup in ${backupKey}` : 'backup failed'}`,
  );
  persisted.set(valid);
}

/**
 * Failures of one entry judged against the entries replayed before it. The pot
 * balance depends on the order, so every candidate list is checked as a whole.
 */
function entryFailuresAgainst(
  session: Session,
  entry: SessionEntry,
  entries: readonly SessionEntry[],
): SessionFailure[] {
  const failures: SessionFailure[] = [];
  const ids = new Set(session.players.map(player => player.id));
  const keys = Object.keys(entry.deltas);
  const unknown = keys.filter(key => !ids.has(key));
  if (unknown.length > 0) {
    failures.push({
      code: 'unknownPlayers',
      entryId: entry.id,
      playerIds: unknown,
    });
  }
  if (entry.kind !== 'adjust') {
    // A riichi debits one player; hands and draws distribute across the table.
    if (entry.kind !== 'riichi' && keys.length !== ids.size) {
      failures.push({ code: 'uncoveredPlayers', entryId: entry.id });
    }
    const sum =
      keys.reduce((total, key) => total + (entry.deltas[key] ?? 0), 0) +
      entry.potDelta;
    if (sum !== 0) {
      failures.push({ code: 'nonZeroSum', entryId: entry.id, sum });
    }
  }
  const pot = potBefore(entries, entry);
  if (pot + entry.potDelta < 0) {
    failures.push({
      amount: -entry.potDelta,
      code: 'potUnderflow',
      entryId: entry.id,
      pot,
    });
  }
  return failures;
}

/** English log text of one failure; user-facing copy lives in the game page. */
function failureMessage(failure: SessionFailure): string {
  switch (failure.code) {
    case 'entryNotFound':
      return `entry not found: ${failure.entryId}`;
    case 'nonZeroSum':
      return `entry ${failure.entryId} deltas and pot delta sum to ${String(failure.sum)}, expected 0`;
    case 'playerCount':
      return `session needs ${String(MIN_PLAYERS)}-${String(MAX_PLAYERS)} players, got ${String(failure.count)}`;
    case 'playerNotFound':
      return `player not found: ${failure.playerId}`;
    case 'potUnderflow':
      return `entry ${failure.entryId} takes ${String(failure.amount)} from a pot of ${String(failure.pot)}`;
    case 'sessionNotFound':
      return `session not found: ${failure.sessionId}`;
    case 'uncoveredPlayers':
      return `entry ${failure.entryId} must cover every player`;
    case 'unknownPlayers':
      return `entry ${failure.entryId} references unknown players: ${failure.playerIds.join(', ')}`;
  }
}

function newId(): string {
  return crypto.randomUUID();
}

/** Pot after replaying every entry that precedes `entry`; the entry itself is skipped by id. */
function potBefore(
  entries: readonly SessionEntry[],
  entry: SessionEntry,
): number {
  let pot = 0;
  for (const other of entries) {
    if (other.id !== entry.id && compareEntries(other, entry) < 0) {
      pot += other.potDelta;
    }
  }
  return pot;
}

/** Ascending `createdAt`; the stable sort keeps insertion order for ties. */
function sortEntries(entries: readonly SessionEntry[]): SessionEntry[] {
  return entries.toSorted((a, b) => a.createdAt - b.createdAt);
}

let shared: SessionsStore | undefined;

/** App-wide session store, created on first use so imports stay pure. */
export function getSessionsStore(): SessionsStore {
  shared ??= createSessionsStore();
  return shared;
}
