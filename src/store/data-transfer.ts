/**
 * Whole-app JSON backup. The file is
 * `{ version, exportedAt, settings, sessions, draft? }`; importing validates the
 * file completely and only then replaces the stores, so a broken file leaves the
 * current data untouched.
 *
 * The file carries its own format version, independent of the localStorage
 * envelopes: it travels between installs, while storage versions this browser's
 * keys. A bump of one must not move the other.
 *
 * `draft` is optional. Files written before the calculator draft was covered
 * keep importing, and a corrupt draft section is skipped instead of failing the
 * sessions and settings the file carries.
 */
import * as v from 'valibot';

import {
  draftSchema,
  type DraftPayload,
  HAND_DRAFT_STORAGE_NAME,
  readStoredDraft,
} from '../pages/calculator/input-state';
import { saveStored, type StorageLike } from './persistence';
import { type Session, sessionsIssues, sessionsSchema } from './sessions';
import { type Settings, settingsSchema } from './settings';

export const EXPORT_VERSION = 1;

export interface DataSnapshot {
  /** In-progress hand of the points calculator. */
  draft?: DraftPayload;
  sessions: Session[];
  settings: Settings;
}

/** What an imported file carried in its optional `draft` section. */
export type DraftOutcome = 'none' | 'restored' | 'skipped';

/** Calculator draft section of a backup, typed by the draft store's schema. */
export type { DraftPayload };

export interface ExportedFile extends DataSnapshot {
  /** ISO 8601 timestamp of the export. */
  exportedAt: string;
  version: number;
}

export const exportSchema = v.object({
  draft: v.optional(draftSchema),
  exportedAt: v.string(),
  sessions: sessionsSchema,
  settings: settingsSchema,
  version: v.literal(EXPORT_VERSION),
});

/** Everything but the draft: a corrupt draft section must not reject the file. */
const coreSchema = v.omit(exportSchema, ['draft']);

/** Probes the optional draft section on its own. */
const draftSectionSchema = v.object({ draft: v.optional(draftSchema) });

export type ImportResult =
  | { draft: DraftOutcome; ok: true; snapshot: DataSnapshot }
  | { error: string; ok: false };

/** Stores the import writes to; every member accepts a validated value. */
export interface ImportTarget {
  /** Returns false when the storage backend rejected the draft write. */
  replaceDraft(draft: DraftPayload): boolean;
  replaceSessions(sessions: readonly Session[]): void;
  replaceSettings(settings: Settings): void;
}

/**
 * Applies a snapshot accepted by `validateImport`. Sessions go first, so a
 * rejection leaves settings and draft untouched; returns false when the draft
 * write was rejected.
 */
export function applyImport(
  snapshot: DataSnapshot,
  target: ImportTarget,
): boolean {
  target.replaceSessions(snapshot.sessions);
  target.replaceSettings(snapshot.settings);
  return snapshot.draft === undefined || target.replaceDraft(snapshot.draft);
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

/** Calculator draft from its own storage key; `undefined` when none is stored. */
export function readDraft(storage?: StorageLike): DraftPayload | undefined {
  return readStoredDraft(storage);
}

/** Validates a backup document into a snapshot, or reports why it was rejected. */
export function validateImport(json: string): ImportResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    return { error: `invalid JSON: ${reason}`, ok: false };
  }
  const result = v.safeParse(coreSchema, parsed);
  if (!result.success) {
    return { error: v.summarize(result.issues), ok: false };
  }
  const issues = sessionsIssues(result.output.sessions);
  if (issues.length > 0) {
    return { error: issues.join('; '), ok: false };
  }
  const draft = v.safeParse(draftSectionSchema, parsed);
  const restored = draft.success ? draft.output.draft : undefined;
  return {
    draft: !draft.success ? 'skipped' : restored ? 'restored' : 'none',
    ok: true,
    snapshot: {
      ...(restored === undefined ? {} : { draft: restored }),
      sessions: result.output.sessions,
      settings: result.output.settings,
    },
  };
}

/** Writes a validated draft back to the calculator's own key. */
export function writeDraft(
  draft: DraftPayload,
  storage?: StorageLike,
): boolean {
  return saveStored(HAND_DRAFT_STORAGE_NAME, draftSchema, draft, { storage });
}
