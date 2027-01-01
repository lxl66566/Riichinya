import type { YakuName } from 'riichi-score';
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
import {
  DEFAULT_WIND_CYCLE,
  RULE_WIND_CYCLES,
  seatsFor,
  WIND_CYCLE_WINDS,
  WIND_CYCLES,
  type WindCycle,
} from '../core/rules';
import type { Direction, LimitId, RuleKind, WinMethod } from '../core/types';
import {
  copyStoredRaw,
  createPersistentSignal,
  type PersistentSignal,
  saveStored,
  type StorageLike,
  type StorageOptions,
  storageKey,
  type StoredInspection,
} from './persistence';

/** Multiplier turning `Session.uma` entries into points. */
export const UMA_UNIT = 1000;
// Re-exported so the calculator pages keep one import site for table constants.
export { RIICHI_STICK_VALUE };

/** A session may be created before it has a full table. */
export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 4;

/** Upper bound of a session's honba, matching the round dialog stepper. */
export const MAX_HONBA = 99;

/** Structured record of a score correction; keeps the player resolvable after renames. */
export interface AdjustEntryDetail {
  playerId?: string;
  source: 'adjust';
}

export interface CalculatorHandDetail extends HandRoleFields {
  fu: number;
  han: number;
  honba: number;
  /** Present when the score hit a limit tier; replaces fu/han in the label. */
  limit?: LimitId;
  /** Received points including honba and the stick pot. */
  points: number;
  /** Hand number within the round; legacy details omit it and keep their stored label. */
  roundNumber?: number;
  /** Round wind of the scored hand; legacy labels render it as 东场/東場. */
  roundWind: Direction;
  source: 'calculator';
  winMethod: WinMethod;
  /** Yaku ids in scored order; labels render their localized names. */
  yaku: YakuName[];
}

export type EntryDetail =
  | AdjustEntryDetail
  | HandEntryDetail
  | QuickDrawDetail
  | RiichiEntryDetail;

export type EntryKind = 'adjust' | 'draw' | 'hand' | 'riichi';

/** Structured record of a hand entry; lets the log re-render in the UI locale. */
export type HandEntryDetail = CalculatorHandDetail | QuickHandDetail;

export interface HandRoleFields {
  /** Dealer at the moment the hand was recorded, so the entry can be re-mapped. */
  dealerPlayerId?: string;
  discarderPlayerId?: string;
  riichiSticks?: number;
  winnerPlayerId?: string;
}

/**
 * Structured record of a quick draw: who declared tenpai at the exhaustive
 * draw, so the log re-renders the split with current names.
 */
export interface QuickDrawDetail {
  /** Honba of the drawn hand, for the log label. */
  honba: number;
  /** Round marker as shown when the draw was recorded; empty when blank. */
  roundText: string;
  source: 'quick-draw';
  /** Players who declared tenpai; the remaining seats paid the noten share. */
  tenpaiPlayerIds: string[];
}

export interface QuickHandDetail extends HandRoleFields {
  fu?: number;
  han?: number;
  honba: number;
  /** Round marker as typed into the quick-hand dialog; empty when blank. */
  roundText: string;
  source: 'quick';
  winMethod: WinMethod;
  /** True when the winner is the dealer; splits the tsumo label. */
  winnerIsDealer: boolean;
}

/** Structured record of a riichi declaration; keeps the declarer resolvable after renames. */
export interface RiichiEntryDetail {
  declarerPlayerId?: string;
  source: 'riichi';
}

export interface RulePreset {
  returnScore: number;
  startScore: number;
  uma: readonly number[];
}

export interface Session {
  createdAt: number;
  /** Player sitting as dealer this hand; stays attached across seat reorders. */
  dealerPlayerId: string;
  entries: SessionEntry[];
  /** Current honba of the next hand to record. */
  honba: number;
  id: string;
  name: string;
  players: SessionPlayer[];
  returnScore: number;
  /** Hand number within the current round wind. */
  roundNumber: number;
  roundWind: Direction;
  rule: RuleKind;
  startScore: number;
  /** Uma in 1000-point units, indexed by rank - 1. */
  uma: number[];
  /** Round-wind ladder the marker cycles through. */
  windCycle: WindCycle;
}

export interface SessionEntry {
  createdAt: number;
  /**
   * Final score change per player id. Hands, draws and riichi sum to 0 together
   * with `potDelta`; an adjustment corrects the table and may be unbalanced.
   */
  deltas: Record<string, number>;
  /** Structured record; the log renders it in the UI locale when set. */
  detail?: EntryDetail;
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

// Points and timestamps must stay safe integers, because JSON.stringify
// serializes Infinity to null, which would break the schema on the next load.
const integerSchema = v.pipe(v.number(), v.safeInteger());

const LIMIT_IDS = [
  'baiman',
  'double-yakuman',
  'haneman',
  'mangan',
  'quadruple-yakuman',
  'sanbaiman',
  'triple-yakuman',
  'yakuman',
] as const satisfies readonly LimitId[];

/** Every yaku the catalog knows, so a stored id still parses. */
export const DETAIL_YAKU_IDS = [
  'chankan',
  'chanta',
  'chiihou',
  'chiitoitsu',
  'chinitsu',
  'chinroutou',
  'chuuren-poutou',
  'chun',
  'daisangen',
  'daisuushii',
  'double-riichi',
  'haitei',
  'haku',
  'hatsu',
  'honitsu',
  'honroutou',
  'houtei',
  'iipeiko',
  'ippatsu',
  'ittsuu',
  'junchan',
  'kokushi-musou',
  'menzen-tsumo',
  'pinfu',
  'riichi',
  'rinshan-kaihou',
  'round-wind',
  'ryanpeikou',
  'ryuuiisou',
  'sanankou',
  'sankantsu',
  'sanshoku',
  'sanshoku-doukou',
  'seat-wind',
  'shousangen',
  'shousuushii',
  'suuankou',
  'suukantsu',
  'tanyao',
  'tenhou',
  'toitoi',
  'tsuuiisou',
] as const satisfies readonly YakuName[];

const roleFields = {
  dealerPlayerId: v.optional(v.string()),
  discarderPlayerId: v.optional(v.string()),
  riichiSticks: v.optional(integerSchema),
  winnerPlayerId: v.optional(v.string()),
};

const entryDetailSchema = v.variant('source', [
  v.object({
    declarerPlayerId: v.optional(v.string()),
    source: v.literal('riichi'),
  }),
  v.object({ playerId: v.optional(v.string()), source: v.literal('adjust') }),
  v.object({
    ...roleFields,
    fu: integerSchema,
    han: integerSchema,
    honba: integerSchema,
    limit: v.optional(v.picklist(LIMIT_IDS)),
    points: integerSchema,
    roundNumber: v.optional(integerSchema),
    roundWind: v.picklist(['east', 'north', 'south', 'west']),
    source: v.literal('calculator'),
    winMethod: v.picklist(['ron', 'tsumo']),
    yaku: v.array(v.picklist(DETAIL_YAKU_IDS)),
  }),
  v.pipe(
    v.object({
      ...roleFields,
      fu: v.optional(integerSchema),
      han: v.optional(integerSchema),
      honba: integerSchema,
      roundText: v.string(),
      source: v.literal('quick'),
      winMethod: v.picklist(['ron', 'tsumo']),
      winnerIsDealer: v.boolean(),
    }),
    // Quick hands carry fu and han together or leave both out, so a label
    // never renders half of the pair.
    v.check(
      detail => (detail.fu === undefined) === (detail.han === undefined),
      'fu and han must be set together',
    ),
  ),
  v.object({
    honba: integerSchema,
    roundText: v.string(),
    source: v.literal('quick-draw'),
    tenpaiPlayerIds: v.array(v.string()),
  }),
]);

// `potDelta` is optional with a default so data stored before the pot existed
// still loads as an empty pot.
const entrySchema = v.object({
  createdAt: integerSchema,
  deltas: v.record(v.string(), integerSchema),
  detail: v.optional(entryDetailSchema),
  id: v.string(),
  kind: v.picklist(['adjust', 'draw', 'hand', 'riichi']),
  label: v.string(),
  potDelta: v.optional(integerSchema, 0),
});

// Round state arrived after the first stored sessions; missing fields default
// to the first player dealing in the east round, which matches the old mapping.
const sessionShapeSchema = v.object({
  createdAt: integerSchema,
  dealerPlayerId: v.optional(v.string()),
  entries: v.array(entrySchema),
  honba: v.optional(integerSchema),
  id: v.string(),
  name: v.string(),
  players: v.array(playerSchema),
  returnScore: integerSchema,
  roundNumber: v.optional(integerSchema),
  roundWind: v.optional(v.picklist(['east', 'north', 'south', 'west'])),
  rule: v.picklist(['sanma', 'yonma']),
  startScore: integerSchema,
  uma: v.array(integerSchema),
  windCycle: v.optional(v.picklist(WIND_CYCLES)),
});

const sessionSchema = v.pipe(
  sessionShapeSchema,
  v.transform((raw): Session => ({
    ...raw,
    dealerPlayerId: raw.dealerPlayerId ?? raw.players[0]?.id ?? '',
    entries: sortEntries(raw.entries),
    // Older builds let renchan push honba past the dialog limit; clamping on
    // load keeps existing sessions usable under the current bound.
    honba: Math.min(raw.honba ?? 0, MAX_HONBA),
    roundNumber: raw.roundNumber ?? 1,
    roundWind: raw.roundWind ?? 'east',
    windCycle: raw.windCycle ?? DEFAULT_WIND_CYCLE[raw.rule],
  })),
);

// Write-boundary validation checks the shape only: the transform above sorts
// entries and fills defaults, which loads and imports need but a rejected
// write discards.
const sessionListShapeSchema = v.array(sessionShapeSchema);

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
  Pick<
    SessionEntry,
    'createdAt' | 'deltas' | 'detail' | 'kind' | 'label' | 'potDelta'
  >
>;

export interface RankedTotal {
  playerId: string;
  playerName: string;
  rank: number;
  /** Seat order, used to break ties. */
  seat: number;
  total: number;
}

export interface SeatedPlayer {
  direction: Direction;
  index: number;
  player: SessionPlayer;
}

/** Rejection reason of a store edit; the codes are stable, the message is for logs. */
export type SessionFailure =
  | { amount: number; code: 'potLeftover'; entryId: string; pot: number }
  | { amount: number; code: 'potUnderflow'; entryId: string; pot: number }
  | { code: 'dealerNotFound'; playerId: string }
  | { code: 'drawPotNonZero'; entryId: string; potDelta: number }
  | { code: 'duplicateEntryId'; entryId: string }
  | { code: 'duplicateSessionId'; sessionId: string }
  | { code: 'entryNotFound'; entryId: string }
  | { code: 'honbaInvalid'; count: number }
  | { code: 'invalidSession'; issues: string[] }
  | { code: 'nonZeroSum'; entryId: string; sum: number }
  | { code: 'playerCount'; count: number; expected?: number }
  | { code: 'playerNameDuplicate'; name: string }
  | { code: 'playerNotFound'; playerId: string }
  | { code: 'playerOrderInvalid' }
  | { code: 'riichiEntryInvalid'; entryId: string }
  | { code: 'roundNumberInvalid'; count: number }
  | { code: 'roundWindInvalid' }
  | { code: 'ruleSeats'; count: number; expected: number }
  | { code: 'sessionNotFound'; sessionId: string }
  | { code: 'umaCount'; count: number; expected: number }
  | { code: 'uncoveredPlayers'; entryId: string }
  | { code: 'unknownPlayers'; entryId: string; playerIds: string[] }
  | { code: 'windCycleInvalid' };

export interface SessionsStore extends PersistentSignal<Session[]> {
  /** Appends entries and applies a round-state patch in one atomic write. */
  addEntries(
    sessionId: string,
    entries: readonly SessionEntry[],
    patch?: SessionStatePatch,
  ): void;
  addEntry(sessionId: string, entry: SessionEntry): void;
  addSession(session: Session): void;
  deleteEntry(sessionId: string, entryId: string): void;
  deleteSession(sessionId: string): void;
  renamePlayer(sessionId: string, playerId: string, name: string): void;
  renameSession(sessionId: string, name: string): void;
  /** Replaces the whole list; the import flow calls this after validation. */
  replaceSessions(sessions: readonly Session[]): void;
  updateEntry(sessionId: string, entryId: string, patch: EntryPatch): void;
  updateSessionState(sessionId: string, patch: SessionStatePatch): void;
  updateSessionTable(sessionId: string, patch: SessionTablePatch): void;
}

/** Current round values a table can correct; omitted fields stay as stored. */
export interface SessionStatePatch {
  dealerPlayerId?: string;
  honba?: number;
  roundNumber?: number;
  roundWind?: Direction;
  windCycle?: WindCycle;
}

/** Table values a created session can still correct; omitted fields stay as stored. */
export interface SessionTablePatch {
  /** Turn order of the seats; a permutation of the stored player ids. */
  playerOrder?: readonly string[];
  returnScore?: number;
  /** Only a table whose seats and log fit the new rule may switch. */
  rule?: RuleKind;
  startScore?: number;
  /** Uma in 1000-point units, indexed by rank - 1. */
  uma?: readonly number[];
}

export interface Standing extends RankedTotal {
  /** `total - returnScore + uma`. */
  final: number;
  uma: number;
}

export type StandingsResult =
  | { error: string; ok: false }
  | { ok: true; standings: Standing[] };

/** Table values the settlement depends on; a stored session supplies `players.length`. */
export interface TableBalance {
  /** Seats the table settles; only the first `playerCount` uma slots pay out. */
  playerCount: number;
  returnScore: number;
  startScore: number;
  /** Uma in 1000-point units, indexed by rank - 1. */
  uma: readonly number[];
}

/** A rejected store edit: `failures` lets the UI translate without parsing text. */
export class SessionError extends Error {
  readonly failures: readonly SessionFailure[];

  constructor(failures: readonly SessionFailure[]) {
    super(failures.map(failureMessage).join('; '));
    this.failures = failures;
    this.name = 'SessionError';
  }
}

export function addEntries(
  session: Session,
  additions: readonly SessionEntry[],
): Session {
  const entries = [...session.entries, ...additions];
  assertValidEntries(
    session,
    entries,
    new Set(additions.map(entry => entry.id)),
  );
  return { ...session, entries: sortEntries(entries) };
}

export function addEntry(session: Session, entry: SessionEntry): Session {
  return addEntries(session, [entry]);
}

/** Final ranking with uma/oka applied; needs the full table for the rule. */
export function computeStandings(
  session: Session,
  ranked: readonly RankedTotal[] = rankPlayers(session),
): StandingsResult {
  const expected = RULE_PLAYER_COUNT[session.rule];
  const actual = session.players.length;
  if (actual !== expected) {
    return {
      error: `${session.rule} needs ${String(expected)} players, got ${String(actual)}`,
      ok: false,
    };
  }
  const standings = ranked.map(row => {
    const uma = (session.uma[row.rank - 1] ?? 0) * UMA_UNIT;
    return { ...row, final: row.total - session.returnScore + uma, uma };
  });
  return { ok: true, standings };
}

/** Builds a session with the rule preset applied and no entries yet. */
export function createSession(input: CreateSessionInput): Session {
  const count = input.playerNames.length;
  const expected = RULE_PLAYER_COUNT[input.rule];
  if (count !== expected) {
    throw new SessionError([{ code: 'playerCount', count, expected }]);
  }
  const preset = RULE_PRESETS[input.rule];
  const players = input.playerNames.map(name => ({ id: newId(), name }));
  return {
    createdAt: input.createdAt ?? Date.now(),
    // A fresh table deals east from the first listed player.
    dealerPlayerId: players[0]?.id ?? '',
    entries: [],
    honba: 0,
    id: newId(),
    name: input.name,
    players,
    returnScore: preset.returnScore,
    roundNumber: 1,
    roundWind: 'east',
    rule: input.rule,
    startScore: preset.startScore,
    uma: [...preset.uma],
    windCycle: DEFAULT_WIND_CYCLE[input.rule],
  };
}

export function createSessionsStore(
  storage?: StorageLike,
  events?: EventTarget,
): SessionsStore {
  const storageOptions: StorageOptions = { storage };
  const persisted = createPersistentSignal(
    SESSIONS_STORAGE_NAME,
    sessionsSchema,
    [],
    // Sessions have shipped at version 1 only; the hook exists so the next
    // bump upgrades stored tables instead of quarantining them.
    {
      ...storageOptions,
      events,
      merge: mergeSessions,
      migrate: migrateSessions,
      onInspection: inspection => {
        backupRejectedPayload(inspection, storageOptions);
      },
    },
  );
  dropInvalidSessions(persisted, storageOptions);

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
      const next = updater(current);
      // Every mutation passes the schema check here, so no edit path can put a
      // value into the persisted signal that the next flush would refuse.
      assertSessionsSchema([next]);
      const sessions = [...previous];
      sessions[index] = next;
      return sessions;
    });
  };

  return {
    ...persisted,
    addEntries: (sessionId, entries, patch) => {
      update(sessionId, session => {
        const next = addEntries(session, entries);
        return patch === undefined ? next : updateSessionState(next, patch);
      });
    },
    addEntry: (sessionId, entry) => {
      update(sessionId, session => addEntry(session, entry));
    },
    addSession: session => {
      assertSessionsSchema([session]);
      const normalized = { ...session, entries: sortEntries(session.entries) };
      const expected = RULE_PLAYER_COUNT[normalized.rule];
      if (normalized.players.length !== expected) {
        throw new SessionError([
          { code: 'playerCount', count: normalized.players.length, expected },
        ]);
      }
      const issues = sessionIssues(normalized);
      if (issues.length > 0) {
        throw new SessionError([{ code: 'invalidSession', issues }]);
      }
      persisted.set(previous => {
        if (previous.some(existing => existing.id === normalized.id)) {
          throw new SessionError([
            { code: 'duplicateSessionId', sessionId: normalized.id },
          ]);
        }
        return [...previous, normalized];
      });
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
    replaceSessions: sessions => {
      assertSessionsSchema(sessions);
      const normalized = sessions.map(session => ({
        ...session,
        entries: sortEntries(session.entries),
      }));
      const issues = sessionsIssues(normalized);
      if (issues.length > 0) {
        throw new SessionError([{ code: 'invalidSession', issues }]);
      }
      persisted.set(normalized);
    },
    updateEntry: (sessionId, entryId, patch) => {
      update(sessionId, session => updateEntry(session, entryId, patch));
    },
    updateSessionState: (sessionId, patch) => {
      update(sessionId, session => updateSessionState(session, patch));
    },
    updateSessionTable: (sessionId, patch) => {
      update(sessionId, session => updateSessionTable(session, patch));
    },
  };
}

/** Index of the dealer in `players`; validation keeps it inside the roster. */
export function dealerSeatIndex(session: Session): number {
  const index = session.players.findIndex(
    player => player.id === session.dealerPlayerId,
  );
  return index === -1 ? 0 : index;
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
  return entryFailuresAt(session, entry, potBefore(session.entries, entry));
}

/**
 * Strict kind-specific pot invariants of a new or edited entry, judged against
 * the pot replayed before it. Underflow stays with the generic replay check.
 */
export function entryWriteFailures(
  entry: Pick<SessionEntry, 'deltas' | 'id' | 'kind' | 'potDelta'>,
  potBeforeValue: number,
): SessionFailure[] {
  switch (entry.kind) {
    case 'adjust':
      return [];
    case 'draw':
      return entry.potDelta === 0
        ? []
        : [
            {
              code: 'drawPotNonZero',
              entryId: entry.id,
              potDelta: entry.potDelta,
            },
          ];
    case 'hand': {
      const leftover = potBeforeValue + entry.potDelta;
      return leftover > 0
        ? [
            {
              amount: leftover,
              code: 'potLeftover',
              entryId: entry.id,
              pot: potBeforeValue,
            },
          ]
        : [];
    }
    case 'riichi': {
      const payers = Object.entries(entry.deltas).filter(
        ([, delta]) => delta !== 0,
      );
      const valid =
        entry.potDelta > 0 &&
        entry.potDelta % RIICHI_STICK_VALUE === 0 &&
        payers.length === 1 &&
        payers[0]?.[1] === -entry.potDelta;
      return valid ? [] : [{ code: 'riichiEntryInvalid', entryId: entry.id }];
    }
  }
}

/**
 * Combines two tabs' session lists without dropping either side's edits.
 * Sessions are matched by id and entries by id; on a conflicting entry or
 * session field the local copy wins, since it is about to be flushed.
 */
export function mergeSessions(
  local: readonly Session[],
  remote: readonly Session[],
): Session[] {
  const remoteById = new Map(
    remote.map(session => [session.id, session] as const),
  );
  const merged: Session[] = [];
  const seen = new Set<string>();
  for (const localSession of local) {
    seen.add(localSession.id);
    const remoteSession = remoteById.get(localSession.id);
    merged.push(
      remoteSession === undefined
        ? localSession
        : mergeSessionEntries(localSession, remoteSession),
    );
  }
  for (const remoteSession of remote) {
    if (!seen.has(remoteSession.id)) {
      merged.push(remoteSession);
    }
  }
  return merged;
}

/**
 * Upgrades a sessions envelope written by an older storage version. The schema
 * has not changed since version 1, the first shipped one, so shipped versions
 * pass through; a schema change adds its conversion branch here.
 */
export function migrateSessions(data: unknown, fromVersion: number): unknown {
  return fromVersion >= 1 ? data : undefined;
}

/**
 * Random id for sessions, players and entries. `crypto.randomUUID` needs a
 * secure context, so plain-HTTP hosting falls back to `getRandomValues` hex.
 */
export function newId(): string {
  if (typeof crypto === 'object' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
}

/** Timestamp for a new entry, strictly after every entry already in the log. */
export function nextEntryCreatedAt(session: Session): number {
  const latest = session.entries.reduce(
    (max, entry) => Math.max(max, entry.createdAt),
    0,
  );
  return Math.max(Date.now(), latest + 1);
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

/**
 * Pot after replaying the entries before `entry`; a new entry (undefined) sees
 * the whole current pot. Previews use this to match the store replay exactly.
 */
export function potBeforeEntry(
  session: Session,
  entry: SessionEntry | undefined,
): number {
  return entry === undefined
    ? sessionPot(session)
    : potBefore(session.entries, entry);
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
  const trimmed = name.trim();
  if (
    session.players.some(
      player => player.id !== playerId && player.name.trim() === trimmed,
    )
  ) {
    throw new SessionError([{ code: 'playerNameDuplicate', name: trimmed }]);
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

/** Direction of one player index, rotating so the dealer sits east. */
export function seatDirectionOf(session: Session, index: number): Direction {
  const seats = seatsFor(session.rule);
  const offset = index - dealerSeatIndex(session);
  return (
    seats[((offset % seats.length) + seats.length) % seats.length] ?? 'east'
  );
}

/** Problem list for a whole session; empty when consistent. */
export function sessionIssues(session: Session): string[] {
  const issues: string[] = [];
  const count = session.players.length;
  const expected = RULE_PLAYER_COUNT[session.rule];
  if (count < MIN_PLAYERS || count > expected) {
    issues.push(`session ${session.id} has ${String(count)} players`);
  }
  if (!session.players.some(player => player.id === session.dealerPlayerId)) {
    issues.push(
      `session ${session.id} has dealer ${session.dealerPlayerId} outside its players`,
    );
  }
  if (!RULE_WIND_CYCLES[session.rule].includes(session.windCycle)) {
    issues.push(
      `session ${session.id} has wind cycle ${session.windCycle} outside its rule`,
    );
  }
  if (!WIND_CYCLE_WINDS[session.windCycle].includes(session.roundWind)) {
    issues.push(
      `session ${session.id} has round wind ${session.roundWind} outside its wind cycle`,
    );
  }
  if (!Number.isInteger(session.roundNumber) || session.roundNumber < 1) {
    issues.push(
      `session ${session.id} has round number ${String(session.roundNumber)}`,
    );
  }
  if (
    !Number.isInteger(session.honba) ||
    session.honba < 0 ||
    session.honba > MAX_HONBA
  ) {
    issues.push(
      `session ${session.id} has honba ${String(session.honba)} outside 0..${String(MAX_HONBA)}`,
    );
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
  const entryIds = new Set<string>();
  for (const { entry, pot } of entriesWithPotBefore(session.entries)) {
    if (entryIds.has(entry.id)) {
      issues.push(`session ${session.id} repeats entry id ${entry.id}`);
    }
    entryIds.add(entry.id);
    issues.push(...entryFailuresAt(session, entry, pot).map(failureMessage));
  }
  return issues;
}

/** Points in the riichi-stick pot; validation keeps it non-negative. */
export function sessionPot(session: Session): number {
  return session.entries.reduce((total, entry) => total + entry.potDelta, 0);
}

/** Every seated player with the direction derived from the current dealer. */
export function sessionSeatList(session: Session): SeatedPlayer[] {
  return session.players.map((player, index) => ({
    direction: seatDirectionOf(session, index),
    index,
    player,
  }));
}

/** Problem list for a stored session list, including repeated session ids. */
export function sessionsIssues(sessions: readonly Session[]): string[] {
  const issues: string[] = [];
  const ids = new Set<string>();
  for (const session of sessions) {
    if (ids.has(session.id)) {
      issues.push(`repeated session id ${session.id}`);
    }
    ids.add(session.id);
    issues.push(...sessionIssues(session));
  }
  return issues;
}

/**
 * Sum of the settled finals: the points the table creates (positive) or destroys
 * (negative) once every seat is ranked. Zero means the table settles to zero.
 */
export function settlementDrift(table: TableBalance): number {
  const uma = table.uma.slice(0, table.playerCount);
  const umaPoints = UMA_UNIT * uma.reduce((sum, value) => sum + value, 0);
  return (table.startScore - table.returnScore) * table.playerCount + umaPoints;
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
  assertValidEntries(session, entries, new Set([entryId]));
  return { ...session, entries: sortEntries(entries) };
}

/**
 * Corrects the preset of a stored table. A rule switch keeps the log only when
 * every seat and delta still fits the new rule; an empty table drops the seats
 * the new rule does not deal in, because no entry references them.
 */
export function updateSessionState(
  session: Session,
  patch: SessionStatePatch,
): Session {
  const dealerPlayerId = patch.dealerPlayerId ?? session.dealerPlayerId;
  const honba = patch.honba ?? session.honba;
  const roundNumber = patch.roundNumber ?? session.roundNumber;
  const roundWind = patch.roundWind ?? session.roundWind;
  const windCycle = patch.windCycle ?? session.windCycle;
  const failures: SessionFailure[] = [];
  if (!session.players.some(player => player.id === dealerPlayerId)) {
    failures.push({ code: 'dealerNotFound', playerId: dealerPlayerId });
  }
  if (!Number.isInteger(honba) || honba < 0 || honba > MAX_HONBA) {
    failures.push({ code: 'honbaInvalid', count: honba });
  }
  if (!Number.isInteger(roundNumber) || roundNumber < 1) {
    failures.push({ code: 'roundNumberInvalid', count: roundNumber });
  }
  if (!RULE_WIND_CYCLES[session.rule].includes(windCycle)) {
    failures.push({ code: 'windCycleInvalid' });
  }
  if (!WIND_CYCLE_WINDS[windCycle].includes(roundWind)) {
    failures.push({ code: 'roundWindInvalid' });
  }
  if (failures.length > 0) {
    throw new SessionError(failures);
  }
  const next: Session = {
    ...session,
    dealerPlayerId,
    honba,
    roundNumber,
    roundWind,
    windCycle,
  };
  assertSessionsSchema([next]);
  return next;
}

export function updateSessionTable(
  session: Session,
  patch: SessionTablePatch,
): Session {
  const rule = patch.rule ?? session.rule;
  const expected = RULE_PLAYER_COUNT[rule];
  const uma = [...(patch.uma ?? session.uma)];
  if (uma.length !== expected) {
    throw new SessionError([{ code: 'umaCount', count: uma.length, expected }]);
  }
  let players = session.players;
  if (rule !== session.rule) {
    if (session.entries.length > 0) {
      const seats = new Set(players.map(player => player.id));
      const fits =
        players.length === expected &&
        session.entries.every(entry =>
          Object.keys(entry.deltas).every(playerId => seats.has(playerId)),
        );
      if (!fits) {
        throw new SessionError([
          { code: 'ruleSeats', count: players.length, expected },
        ]);
      }
    } else {
      if (players.length < expected) {
        throw new SessionError([
          { code: 'ruleSeats', count: players.length, expected },
        ]);
      }
      players = players.slice(0, expected);
    }
  }
  if (patch.playerOrder !== undefined) {
    const byId = new Map(players.map(player => [player.id, player] as const));
    const order = patch.playerOrder;
    const permutation =
      order.length === players.length &&
      new Set(order).size === players.length &&
      order.every(playerId => byId.has(playerId));
    if (!permutation) {
      throw new SessionError([{ code: 'playerOrderInvalid' }]);
    }
    const ordered: SessionPlayer[] = [];
    for (const playerId of order) {
      const player = byId.get(playerId);
      if (player) {
        ordered.push(player);
      }
    }
    players = ordered;
  }
  const windCycle = RULE_WIND_CYCLES[rule].includes(session.windCycle)
    ? session.windCycle
    : DEFAULT_WIND_CYCLE[rule];
  const next: Session = {
    ...session,
    dealerPlayerId: players.some(player => player.id === session.dealerPlayerId)
      ? session.dealerPlayerId
      : (players[0]?.id ?? session.dealerPlayerId),
    players,
    returnScore: patch.returnScore ?? session.returnScore,
    // A rule switch keeps the wind cycle when the new rule offers it;
    // otherwise the table falls back to the new rule's full ladder and snaps
    // the round marker into it.
    roundWind: WIND_CYCLE_WINDS[windCycle].includes(session.roundWind)
      ? session.roundWind
      : (WIND_CYCLE_WINDS[windCycle][0] ?? session.roundWind),
    rule,
    startScore: patch.startScore ?? session.startScore,
    uma,
    windCycle,
  };
  assertSessionsSchema([next]);
  const issues = sessionIssues(next);
  if (issues.length > 0) {
    throw new SessionError([{ code: 'invalidSession', issues }]);
  }
  return next;
}

/**
 * Schema check at the store boundary. `sessionIssues` guards semantics; a
 * value the schema refuses would otherwise enter the signal and fail every
 * debounced flush, so every write path rejects it first.
 */
function assertSessionsSchema(sessions: readonly Session[]): void {
  const parsed = v.safeParse(sessionListShapeSchema, sessions);
  if (!parsed.success) {
    throw new SessionError([
      { code: 'invalidSession', issues: [v.summarize(parsed.issues)] },
    ]);
  }
}

/** Rejects the candidate list as a whole, so the pot is checked in replay order. */
function assertValidEntries(
  session: Session,
  entries: readonly SessionEntry[],
  strictIds: ReadonlySet<string> = new Set(),
): void {
  const failures: SessionFailure[] = [];
  const ids = new Set<string>();
  for (const entry of entries) {
    // Id-addressed edits would hit every copy at once, so a repeated id is
    // rejected here instead of being quarantined at the next load.
    if (ids.has(entry.id)) {
      failures.push({ code: 'duplicateEntryId', entryId: entry.id });
    }
    ids.add(entry.id);
  }
  const replayed = entriesWithPotBefore(entries);
  failures.push(
    ...replayed.flatMap(({ entry, pot }) =>
      entryFailuresAt(session, entry, pot),
    ),
  );
  // Only written entries face the strict kind invariants; stored entries keep
  // loading even when an older build allowed a different shape.
  for (const { entry, pot } of replayed) {
    if (strictIds.has(entry.id)) {
      failures.push(...entryWriteFailures(entry, pot));
    }
  }
  if (failures.length > 0) {
    throw new SessionError(failures);
  }
}

/**
 * A sessions payload this build cannot load (unreadable, newer version or
 * schema-mismatching) never reaches `dropInvalidSessions`, because the store
 * already fell back to an empty list. The initial load hands its inspection to
 * this hook, so the raw stored text is copied to the dropped key before the
 * store's first write can overwrite it, without inspecting the JSON again.
 */
function backupRejectedPayload(
  inspection: StoredInspection<Session[]>,
  options: StorageOptions,
): void {
  if (inspection.state !== 'rejected') {
    return;
  }
  const backedUp = copyStoredRaw(
    SESSIONS_STORAGE_NAME,
    DROPPED_SESSIONS_STORAGE_NAME,
    options,
  );
  console.warn(
    `[sessions] stored sessions cannot be loaded (${inspection.reason}); ${backedUp ? `raw copy kept in ${storageKey(DROPPED_SESSIONS_STORAGE_NAME)}` : 'the raw backup copy failed'}`,
  );
}

/** Entry order: ascending `createdAt`, then id for same-time entries. */
function compareEntries(a: SessionEntry, b: SessionEntry): number {
  return a.createdAt - b.createdAt || a.id.localeCompare(b.id);
}

/**
 * Drops stored sessions that fail `sessionIssues` or repeat an id already
 * kept; their entries would silently lose deltas of players the session no
 * longer holds, and id-addressed edits would hit every copy at once. The
 * dropped payload is copied to its own key before the active list is
 * rewritten, so a user can still recover it from storage. The dropped key
 * holds only the latest run: each load overwrites the previous backup,
 * including the raw copy saved by `backupRejectedPayload`.
 */
function dropInvalidSessions(
  persisted: PersistentSignal<Session[]>,
  options: StorageOptions,
): void {
  const loaded = persisted.value();
  const valid: Session[] = [];
  const dropped: Session[] = [];
  const ids = new Set<string>();
  for (const session of loaded) {
    if (sessionIssues(session).length > 0 || ids.has(session.id)) {
      dropped.push(session);
    } else {
      ids.add(session.id);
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
 * Entries in input order with the pot replayed before each; one sorted pass
 * replaces a full scan per entry. Entries that compare equal or share an id
 * exclude each other, matching the strict `< 0` comparison of `potBefore`.
 */
function entriesWithPotBefore(
  entries: readonly SessionEntry[],
): { entry: SessionEntry; pot: number }[] {
  const ordered = entries
    .map((entry, order) => ({ entry, order, pot: 0 }))
    .toSorted((a, b) => compareEntries(a.entry, b.entry));
  const earlierPotById = new Map<string, number>();
  let pot = 0;
  let group: typeof ordered = [];
  const flush = (): void => {
    for (const item of group) {
      item.pot = pot - (earlierPotById.get(item.entry.id) ?? 0);
    }
    for (const item of group) {
      pot += item.entry.potDelta;
      earlierPotById.set(
        item.entry.id,
        (earlierPotById.get(item.entry.id) ?? 0) + item.entry.potDelta,
      );
    }
    group = [];
  };
  let previous: SessionEntry | undefined;
  for (const item of ordered) {
    if (previous !== undefined && compareEntries(previous, item.entry) !== 0) {
      flush();
    }
    group.push(item);
    previous = item.entry;
  }
  flush();
  return ordered
    .toSorted((a, b) => a.order - b.order)
    .map(({ entry, pot: before }) => ({ entry, pot: before }));
}

/**
 * Failures of one entry judged against the pot replayed before it. The pot
 * balance depends on the order, so candidate lists replay it as a whole.
 */
function entryFailuresAt(
  session: Session,
  entry: SessionEntry,
  pot: number,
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
    case 'dealerNotFound':
      return `dealer not found: ${failure.playerId}`;
    case 'drawPotNonZero':
      return `draw entry ${failure.entryId} moves the pot by ${String(failure.potDelta)}`;
    case 'duplicateEntryId':
      return `repeated entry id: ${failure.entryId}`;
    case 'duplicateSessionId':
      return `session id already stored: ${failure.sessionId}`;
    case 'entryNotFound':
      return `entry not found: ${failure.entryId}`;
    case 'honbaInvalid':
      return `honba must be an integer from 0 to ${String(MAX_HONBA)}, got ${String(failure.count)}`;
    case 'invalidSession':
      return `session rejected by validation: ${failure.issues.join('; ')}`;
    case 'nonZeroSum':
      return `entry ${failure.entryId} deltas and pot delta sum to ${String(failure.sum)}, expected 0`;
    case 'playerCount':
      return failure.expected === undefined
        ? `session needs ${String(MIN_PLAYERS)}-${String(MAX_PLAYERS)} players, got ${String(failure.count)}`
        : `session needs ${String(failure.expected)} players, got ${String(failure.count)}`;
    case 'playerNameDuplicate':
      return `player name already in use: ${failure.name}`;
    case 'playerNotFound':
      return `player not found: ${failure.playerId}`;
    case 'playerOrderInvalid':
      return 'player order must be a permutation of the stored players';
    case 'potLeftover':
      return `entry ${failure.entryId} leaves ${String(failure.amount)} in a pot of ${String(failure.pot)}`;
    case 'potUnderflow':
      return `entry ${failure.entryId} takes ${String(failure.amount)} from a pot of ${String(failure.pot)}`;
    case 'riichiEntryInvalid':
      return `riichi entry ${failure.entryId} must move one declarer's whole sticks into the pot`;
    case 'roundNumberInvalid':
      return `round number must be a positive integer, got ${String(failure.count)}`;
    case 'roundWindInvalid':
      return 'round wind is not part of the wind cycle';
    case 'ruleSeats':
      return `rule switch needs ${String(failure.expected)} seats, the log covers ${String(failure.count)}`;
    case 'sessionNotFound':
      return `session not found: ${failure.sessionId}`;
    case 'umaCount':
      return `uma needs ${String(failure.expected)} slots, got ${String(failure.count)}`;
    case 'uncoveredPlayers':
      return `entry ${failure.entryId} must cover every player`;
    case 'unknownPlayers':
      return `entry ${failure.entryId} references unknown players: ${failure.playerIds.join(', ')}`;
    case 'windCycleInvalid':
      return 'wind cycle is not part of the rule';
  }
}

/**
 * Merges the entries of two copies of the same session. The local copy decides
 * the table fields and conflicting entry payloads.
 */
function mergeSessionEntries(local: Session, remote: Session): Session {
  const localIds = new Set(local.entries.map(entry => entry.id));
  const entries = [
    ...local.entries,
    ...remote.entries.filter(entry => !localIds.has(entry.id)),
  ];
  return { ...local, entries: sortEntries(entries) };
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

/** Single entry ordering, shared by display and pot replay (see `compareEntries`). */
function sortEntries(entries: readonly SessionEntry[]): SessionEntry[] {
  return entries.toSorted(compareEntries);
}

let shared: SessionsStore | undefined;

/** App-wide session store, created on first use so imports stay pure. */
export function getSessionsStore(): SessionsStore {
  shared ??= createSessionsStore();
  return shared;
}
