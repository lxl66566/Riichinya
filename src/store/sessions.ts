/**
 * Session scoring domain: immutable values plus a persisted Solid signal.
 *
 * Scores are handled in raw points. `Session.uma` is stored in 1000-point units
 * (`15` means +15000) so the presets read like the 雀魂 UI; the final score is
 * `total - returnScore + uma[rank - 1] * UMA_UNIT`.
 */
import * as v from 'valibot';

import type { RuleKind } from '../core/types';
import {
  createPersistentSignal,
  type PersistentSignal,
  type StorageLike,
} from './persistence';

/** Multiplier turning `Session.uma` entries into points. */
export const UMA_UNIT = 1000;
/** A session may be created before it has a full table. */
export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 4;

export type EntryKind = 'adjust' | 'draw' | 'hand';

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
   * Final score change per player id. Hands and draws sum to 0; an adjustment
   * corrects the table and may be unbalanced.
   */
  deltas: Record<string, number>;
  id: string;
  kind: EntryKind;
  label: string;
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

const entrySchema = v.object({
  createdAt: v.number(),
  deltas: v.record(v.string(), v.number()),
  id: v.string(),
  kind: v.picklist(['adjust', 'draw', 'hand']),
  label: v.string(),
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

/** Storage key name of the session list. */
export const SESSIONS_STORAGE_NAME = 'sessions';

export interface CreateSessionInput {
  createdAt?: number;
  name: string;
  playerNames: readonly string[];
  rule: RuleKind;
}

export type EntryPatch = Partial<
  Pick<SessionEntry, 'createdAt' | 'deltas' | 'kind' | 'label'>
>;

export interface RankedTotal {
  playerId: string;
  playerName: string;
  rank: number;
  /** Seat order, used to break ties. */
  seat: number;
  total: number;
}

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

export function addEntry(session: Session, entry: SessionEntry): Session {
  assertValidEntry(session, entry);
  return { ...session, entries: sortEntries([...session.entries, entry]) };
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
    throw new RangeError(
      `session needs ${String(MIN_PLAYERS)}-${String(MAX_PLAYERS)} players, got ${String(count)}`,
    );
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
  dropInvalidSessions(persisted);

  const update = (
    sessionId: string,
    updater: (session: Session) => Session,
  ): void => {
    persisted.set(previous => {
      const index = previous.findIndex(session => session.id === sessionId);
      const current = previous[index];
      if (!current) {
        throw new RangeError(`session not found: ${sessionId}`);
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
          throw new RangeError(`session not found: ${sessionId}`);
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
    throw new RangeError(`entry not found: ${entryId}`);
  }
  return { ...session, entries };
}

/** Problem list for one entry against its session; empty when consistent. */
export function entryIssues(session: Session, entry: SessionEntry): string[] {
  const issues: string[] = [];
  const ids = new Set(session.players.map(player => player.id));
  const keys = Object.keys(entry.deltas);
  const unknown = keys.filter(key => !ids.has(key));
  if (unknown.length > 0) {
    issues.push(
      `entry ${entry.id} references unknown players: ${unknown.join(', ')}`,
    );
  }
  if (entry.kind !== 'adjust') {
    if (keys.length !== ids.size) {
      issues.push(`entry ${entry.id} must cover every player`);
    }
    const sum = keys.reduce(
      (total, key) => total + (entry.deltas[key] ?? 0),
      0,
    );
    if (sum !== 0) {
      issues.push(`entry ${entry.id} deltas sum to ${String(sum)}, expected 0`);
    }
  }
  return issues;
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
    throw new RangeError(`player not found: ${playerId}`);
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
  for (const entry of entries) {
    assertValidEntry(session, entry);
  }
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
    issues.push(...entryIssues(session, entry));
  }
  return issues;
}

export function updateEntry(
  session: Session,
  entryId: string,
  patch: EntryPatch,
): Session {
  const index = session.entries.findIndex(entry => entry.id === entryId);
  const current = session.entries[index];
  if (!current) {
    throw new RangeError(`entry not found: ${entryId}`);
  }
  const next = { ...current, ...patch };
  assertValidEntry(session, next);
  const entries = [...session.entries];
  entries[index] = next;
  return { ...session, entries: sortEntries(entries) };
}

function assertValidEntry(session: Session, entry: SessionEntry): void {
  const issues = entryIssues(session, entry);
  if (issues.length > 0) {
    throw new TypeError(issues.join('; '));
  }
}

/**
 * Drops stored sessions that fail `sessionIssues`; their entries would silently
 * lose deltas of players the session no longer holds. Reported once.
 */
function dropInvalidSessions(persisted: PersistentSignal<Session[]>): void {
  const loaded = persisted.value();
  const valid: Session[] = [];
  const dropped: string[] = [];
  for (const session of loaded) {
    if (sessionIssues(session).length > 0) {
      dropped.push(session.id);
    } else {
      valid.push(session);
    }
  }
  if (dropped.length === 0) {
    return;
  }
  console.warn(
    `[sessions] dropped ${String(dropped.length)} of ${String(loaded.length)} stored sessions: ${dropped.join(', ')}`,
  );
  persisted.set(valid);
}

function newId(): string {
  return crypto.randomUUID();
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
