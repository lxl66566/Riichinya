/**
 * Quarantined sessions: the diagnostic copy the store keeps under
 * `riichinya:sessions-dropped:vN` before it rewrites the active list. The slot is
 * a single generation, holding either the verbatim text of a sessions payload
 * this build cannot load or the list of sessions that failed validation.
 *
 * Reading never throws, so a corrupt slot still offers its raw download while a
 * restore stays disabled.
 */
import * as v from 'valibot';

import {
  saveStored,
  STORAGE_VERSION,
  storageKeys,
  type StorageLike,
} from '../../store/persistence';
import {
  DROPPED_SESSIONS_STORAGE_NAME,
  type Session,
  sessionIssues,
  sessionsSchema,
} from '../../store/sessions';

export interface DroppedRestorePlan {
  /** Sessions the store accepts, appended to the active list. */
  accepted: Session[];
  /** Sessions that still fail validation; they stay in the slot. */
  rejected: Session[];
}

export interface DroppedSessions {
  /** Verbatim stored text; the download writes it unchanged. */
  raw: string;
  /** True when the slot parses into a list of sessions, so a restore can run. */
  readable: boolean;
  /** Sessions of the slot; empty when the text does not parse into a list. */
  sessions: Session[];
}

/** Reads the slot, or `undefined` when it holds nothing. */
export function inspectDroppedSessions(
  storage?: StorageLike,
): DroppedSessions | undefined {
  const raw = readRaw(storage);
  if (raw === undefined) {
    return undefined;
  }
  const payload = unwrapPayload(raw);
  // A raw copy from a newer build would lose fields the old schema drops, so
  // only its verbatim download stays available.
  if (payload.version !== undefined && payload.version > STORAGE_VERSION) {
    return { raw, readable: false, sessions: [] };
  }
  const parsed = v.safeParse(sessionsSchema, payload.data);
  return {
    raw,
    readable: parsed.success,
    sessions: parsed.success ? parsed.output : [],
  };
}

/**
 * Splits a dropped payload into the sessions the store accepts and the ones it
 * still rejects. `replaceSessions` refuses a list with any issue, so
 * unrecoverable sessions stay quarantined instead of blocking the restore.
 */
export function planDroppedRestore(
  dropped: readonly Session[],
  active: readonly Session[],
): DroppedRestorePlan {
  const ids = new Set(active.map(session => session.id));
  const accepted: Session[] = [];
  const rejected: Session[] = [];
  for (const session of dropped) {
    if (sessionIssues(session).length > 0 || ids.has(session.id)) {
      rejected.push(session);
    } else {
      ids.add(session.id);
      accepted.push(session);
    }
  }
  return { accepted, rejected };
}

/** Merges recoverable sessions into the store; restores memory on a failed flush. */
export function restoreDroppedSessions(
  store: {
    flush(): boolean;
    replaceSessions(sessions: readonly Session[]): void;
    value(): readonly Session[];
  },
  plan: DroppedRestorePlan,
): boolean {
  if (plan.accepted.length === 0) {
    return true;
  }
  const previous = [...store.value()];
  store.replaceSessions([...previous, ...plan.accepted]);
  if (store.flush()) {
    return true;
  }
  store.replaceSessions(previous);
  return false;
}

/** Rewrites the slot to `sessions`, or clears it when nothing is left. */
export function rewriteDroppedSessions(
  sessions: readonly Session[],
  storage?: StorageLike,
): boolean {
  if (sessions.length === 0) {
    clearDroppedSessions(storage);
    return true;
  }
  return saveStored(DROPPED_SESSIONS_STORAGE_NAME, sessionsSchema, sessions, {
    storage,
  });
}

function browserStorage(): StorageLike | undefined {
  try {
    return typeof window === 'undefined' ? undefined : window.localStorage;
  } catch {
    return undefined;
  }
}

/** Removes every version of the slot; a build that migrated one leaves no copy. */
function clearDroppedSessions(storage?: StorageLike): void {
  const target = storage ?? browserStorage();
  if (!target) {
    return;
  }
  for (const key of storageKeys(DROPPED_SESSIONS_STORAGE_NAME)) {
    try {
      target.removeItem(key);
    } catch {
      // Blocked storage never held a value to clear.
    }
  }
}

/** Raw text of the slot, preferring the current key over older versions. */
function readRaw(storage?: StorageLike): string | undefined {
  const target = storage ?? browserStorage();
  if (!target) {
    return undefined;
  }
  for (const key of storageKeys(DROPPED_SESSIONS_STORAGE_NAME)) {
    try {
      const raw = target.getItem(key);
      if (raw !== null) {
        return raw;
      }
    } catch {
      return undefined;
    }
  }
  return undefined;
}

/**
 * Payload behind the storage envelope. A raw copy keeps the envelope of the
 * sessions key, while older slots hold the payload itself.
 */
function unwrapPayload(raw: string): { data: unknown; version?: number } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { data: undefined };
  }
  const envelope = v.safeParse(
    v.object({ data: v.unknown(), version: v.optional(v.number()) }),
    parsed,
  );
  if (!envelope.success) {
    return { data: parsed };
  }
  const { version } = envelope.output;
  return {
    data: envelope.output.data,
    ...(version !== undefined && Number.isInteger(version) && version >= 0
      ? { version }
      : {}),
  };
}
