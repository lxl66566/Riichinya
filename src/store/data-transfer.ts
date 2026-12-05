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
  HAND_DRAFT_STORAGE_NAME,
} from '../pages/calculator/input-state';
import { inspectStored, saveStored, type StorageLike } from './persistence';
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
export type DraftPayload = v.InferOutput<typeof draftSchema>;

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
  | { draft: DraftOutcome; ok: true }
  | { error: string; ok: false };

/** Stores the import writes to; every member accepts a validated value. */
export interface ImportTarget {
  replaceDraft(draft: DraftPayload): void;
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
  const result = v.safeParse(coreSchema, parsed);
  if (!result.success) {
    return { error: v.summarize(result.issues), ok: false };
  }
  const issues = sessionsIssues(result.output.sessions);
  if (issues.length > 0) {
    return { error: issues.join('; '), ok: false };
  }
  const draft = v.safeParse(draftSectionSchema, parsed);
  target.replaceSettings(result.output.settings);
  target.replaceSessions(result.output.sessions);
  const restored = draft.success ? draft.output.draft : undefined;
  if (restored) {
    target.replaceDraft(restored);
  }
  return {
    draft: !draft.success ? 'skipped' : restored ? 'restored' : 'none',
    ok: true,
  };
}

/** Calculator draft from its own storage key; `undefined` when none is stored. */
export function readDraft(storage?: StorageLike): DraftPayload | undefined {
  const stored = inspectStored(HAND_DRAFT_STORAGE_NAME, draftSchema, {
    storage,
  });
  return stored.state === 'loaded' ? stored.value : undefined;
}

/** Writes a validated draft back to the calculator's own key. */
export function writeDraft(
  draft: DraftPayload,
  storage?: StorageLike,
): boolean {
  return saveStored(HAND_DRAFT_STORAGE_NAME, draftSchema, draft, { storage });
}
