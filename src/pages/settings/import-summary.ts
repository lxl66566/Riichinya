/**
 * Dry run of an import for the confirmation step. `importAll` both validates
 * and writes, so it runs against a capture target: a rejected file leaves the
 * stores untouched, an accepted one yields the snapshot to apply on confirm.
 */
import {
  type DataSnapshot,
  type DraftOutcome,
  importAll,
} from '../../store/data-transfer';
import type { Session } from '../../store/sessions';
import { defaultSettings } from '../../store/settings';

export interface DataCounts {
  entries: number;
  sessions: number;
}

export type ImportSummary =
  | {
      counts: DataCounts;
      /** What happened to the calculator draft the file carried. */
      draft: DraftOutcome;
      ok: true;
      snapshot: DataSnapshot;
    }
  | { error: string; ok: false };

export function summarizeImport(json: string): ImportSummary {
  const snapshot: DataSnapshot = { sessions: [], settings: defaultSettings };
  const result = importAll(json, {
    replaceDraft: draft => {
      snapshot.draft = draft;
    },
    replaceSessions: sessions => {
      snapshot.sessions = [...sessions];
    },
    replaceSettings: settings => {
      snapshot.settings = settings;
    },
  });
  if (!result.ok) {
    return { error: result.error, ok: false };
  }
  return {
    counts: summarizeSessions(snapshot.sessions),
    draft: result.draft,
    ok: true,
    snapshot,
  };
}

export function summarizeSessions(sessions: readonly Session[]): DataCounts {
  return {
    entries: sessions.reduce(
      (total, session) => total + session.entries.length,
      0,
    ),
    sessions: sessions.length,
  };
}
