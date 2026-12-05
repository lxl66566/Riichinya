/**
 * Whole-app JSON backup. The file is
 * `{ version, exportedAt, settings, sessions }`; importing validates the file
 * completely and only then replaces the stores, so a broken file leaves the
 * current data untouched.
 *
 * The file carries its own format version, independent of the localStorage
 * envelopes: it travels between installs, while storage versions this browser's
 * keys. A bump of one must not move the other.
 */
import * as v from 'valibot';

import { type Session, sessionsIssues, sessionsSchema } from './sessions';
import { type Settings, settingsSchema } from './settings';

export const EXPORT_VERSION = 1;

export interface DataSnapshot {
  sessions: Session[];
  settings: Settings;
}

export interface ExportedFile extends DataSnapshot {
  /** ISO 8601 timestamp of the export. */
  exportedAt: string;
  version: number;
}

export const exportSchema = v.object({
  exportedAt: v.string(),
  sessions: sessionsSchema,
  settings: settingsSchema,
  version: v.literal(EXPORT_VERSION),
});

export type ImportResult = { error: string; ok: false } | { ok: true };

/** Stores the import writes to; both accept a validated value. */
export interface ImportTarget {
  replaceSessions(sessions: readonly Session[]): void;
  replaceSettings(settings: Settings): void;
}

/** Serializes the current state into a JSON document. */
export function exportAll(
  snapshot: DataSnapshot,
  now: number = Date.now(),
): string {
  const file: ExportedFile = {
    ...snapshot,
    exportedAt: new Date(now).toISOString(),
    version: EXPORT_VERSION,
  };
  return JSON.stringify(file, null, 2);
}

/** Validates a backup document and applies it, or reports why it was rejected. */
export function importAll(json: string, target: ImportTarget): ImportResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    return { error: `invalid JSON: ${reason}`, ok: false };
  }
  const result = v.safeParse(exportSchema, parsed);
  if (!result.success) {
    return { error: v.summarize(result.issues), ok: false };
  }
  const issues = sessionsIssues(result.output.sessions);
  if (issues.length > 0) {
    return { error: issues.join('; '), ok: false };
  }
  target.replaceSettings(result.output.settings);
  target.replaceSessions(result.output.sessions);
  return { ok: true };
}
