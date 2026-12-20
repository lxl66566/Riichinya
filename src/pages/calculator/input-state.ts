/**
 * Persisted calculator draft. The payload keeps the last hand input together
 * with its rule, so the calculator restores the draft regardless of the
 * settings default and switches rules without changing it. Restored drafts are
 * reconciled so older payloads cannot keep impossible situation combinations.
 * Storage versioning comes from the persistence envelope, so the payload keeps
 * no version of its own.
 */
import { createEffect, createSignal, type Accessor } from 'solid-js';
import * as v from 'valibot';

import { ruleOptionsFor } from '../../core/rules';
import type { RuleKind, RuleOptions } from '../../core/types';
import {
  createPersistentSignal,
  inspectStored,
  type LoadOptions,
  type StorageLike,
} from '../../store/persistence';
import { createHandState, type HandState } from './input/hand-state';
import {
  applySituationPatch,
  reconcile,
  type SituationPatch,
} from './input/situation';
import { ALL_TILES } from './input/tiles';

export { validateHandInput } from './input/validate';

export const HAND_DRAFT_STORAGE_NAME = 'calculator-draft';

const directionSchema = v.picklist(['east', 'south', 'west', 'north']);
const meldKindSchema = v.picklist([
  'chi',
  'pon',
  'daiminkan',
  'shouminkan',
  'ankan',
]);
const tileSchema = v.picklist(ALL_TILES);

export const meldSchema = v.object({
  calledIndex: v.optional(v.number()),
  from: v.optional(directionSchema),
  kind: meldKindSchema,
  tiles: v.array(tileSchema),
});

export const ruleOptionsSchema = v.object({
  doubleWindPairFu: v.picklist([2, 4]),
  doubleYakuman: v.object({
    daisuushii: v.boolean(),
    junseiChuuren: v.boolean(),
    kokushi13Wait: v.boolean(),
    suuankouTanki: v.boolean(),
  }),
  kansaiChiitoitsu: v.boolean(),
  kazoeYakuman: v.boolean(),
  kiriageMangan: v.boolean(),
  openPinfuMinimumFu: v.picklist([20, 30]),
  openTanyao: v.boolean(),
});

export const handStateSchema = v.object({
  chankan: v.boolean(),
  chiihou: v.boolean(),
  closedTiles: v.array(tileSchema),
  doraIndicators: v.array(tileSchema),
  doubleRiichi: v.boolean(),
  from: v.optional(directionSchema),
  haitei: v.boolean(),
  honba: v.number(),
  houtei: v.boolean(),
  ippatsu: v.boolean(),
  kita: v.number(),
  melds: v.array(meldSchema),
  riichi: v.boolean(),
  riichiSticks: v.number(),
  rinshan: v.boolean(),
  roundWind: directionSchema,
  rule: v.picklist(['sanma', 'yonma']),
  rules: ruleOptionsSchema,
  seatWind: directionSchema,
  tenhou: v.boolean(),
  uraIndicators: v.array(tileSchema),
  winMethod: v.picklist(['ron', 'tsumo']),
  winningTile: tileSchema,
  winningTileSet: v.optional(v.boolean()),
});

// Drafts written before the payload version was dropped still load: `version`
// is an unknown key the schema strips.
export const draftSchema = v.object({
  hand: handStateSchema,
});

/** Payload of the persisted calculator draft. */
export type DraftPayload = v.InferOutput<typeof draftSchema>;

export interface HandInputDraft {
  /** Cancels a pending debounced write after flushing it; drops event listeners. */
  dispose(): void;
  /** Writes a pending debounced value immediately. */
  flush(): void;
  /** True while the last flushed write was rejected; clears on the next success. */
  lastWriteFailed: Accessor<boolean>;
  set(next: HandState): void;
  value: Accessor<HandState>;
}

/**
 * Restores the saved draft under its own rule; `rule` only seeds an empty
 * calculator when no draft is stored.
 */
export function createHandInputDraft(
  rule: RuleKind,
  storage?: StorageLike,
  defaults?: SituationPatch,
): HandInputDraft {
  const fallback = createHandState(rule, defaultRuleOptions());
  const persisted = createPersistentSignal(
    HAND_DRAFT_STORAGE_NAME,
    draftSchema,
    { hand: fallback },
    draftLoadOptions(storage),
  );
  const stored = persisted.value().hand;
  const restored = reconcile(stored);
  const hand =
    defaults === undefined ? restored : applySituationPatch(restored, defaults);
  if (hand !== stored) {
    persisted.set({ hand });
  }
  return {
    dispose: () => {
      persisted.dispose();
    },
    flush: () => {
      persisted.flush();
    },
    lastWriteFailed: persisted.lastWriteFailed,
    set: next => {
      persisted.set({ hand: next });
    },
    value: () => persisted.value().hand,
  };
}

/** 雀魂 rule preset; every rule kind shares it. */
export function defaultRuleOptions(): RuleOptions {
  return ruleOptionsFor('yonma');
}

/**
 * Upgrades a draft written by an older storage version. The draft schema has
 * not changed across storage versions, so every older payload passes through;
 * a legacy payload's own `version` field is dropped by the schema. A schema
 * change adds its conversion branch here.
 */
export function migrateHandDraft(data: unknown): unknown {
  return data;
}

/**
 * Draft from its own storage key, migrated to the current schema; `undefined`
 * when none is stored or the payload is unusable.
 */
export function readStoredDraft(
  storage?: StorageLike,
): DraftPayload | undefined {
  const stored = inspectStored(
    HAND_DRAFT_STORAGE_NAME,
    draftSchema,
    draftLoadOptions(storage),
  );
  return stored.state === 'loaded' ? stored.value : undefined;
}

/** Name, schema migration and storage every draft reader shares. */
function draftLoadOptions(storage?: StorageLike): LoadOptions {
  return { migrate: migrateHandDraft, storage };
}

const [draftWriteFailed, setDraftWriteFailed] = createSignal(false);

/** Write-failure state of the calculator draft, shown by the app banner. */
export function calculatorDraftWriteFailed(): boolean {
  return draftWriteFailed();
}

/**
 * Publishes one draft's write state; a rejected write outlives the page until a
 * later draft reports a successful one.
 */
export function reportDraftWriteState(draft: HandInputDraft): void {
  setDraftWriteFailed(draft.lastWriteFailed());
}

/** Keeps the app banner in sync with a draft until the calling owner is disposed. */
export function trackDraftWriteState(draft: HandInputDraft): void {
  createEffect(() => {
    reportDraftWriteState(draft);
  });
}
