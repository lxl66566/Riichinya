/**
 * Dry run of an import for the confirmation step. `validateImport` returns the
 * snapshot a rejected file never yields, and the confirm step applies that
 * snapshot through `applyImport`.
 */
import {
  type DataSnapshot,
  type DraftOutcome,
  validateImport,
} from '../../store/data-transfer';
import type { Session } from '../../store/sessions';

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
  const result = validateImport(json);
  if (!result.ok) {
    return { error: result.error, ok: false };
  }
  return {
    counts: summarizeSessions(result.snapshot.sessions),
    draft: result.draft,
    ok: true,
    snapshot: result.snapshot,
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
