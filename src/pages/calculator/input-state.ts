/**
 * Persisted calculator draft. The payload keeps the last hand input and the
 * schema version; a stored draft written under another rule is discarded so a
 * 四麻/三麻 switch never restores illegal tiles.
 */
import { createRuleset } from 'riichi-score';
import type { Accessor } from 'solid-js';
import * as v from 'valibot';

import type { RuleKind, RuleOptions } from '../../core/types';
import {
  createPersistentSignal,
  type StorageLike,
} from '../../store/persistence';
import { ALL_TILES, createHandState, type HandState } from './input/hand';

export { validateHandInput } from './input/validate';

export const HAND_DRAFT_STORAGE_NAME = 'calculator-draft';
/** Bumped when the stored hand shape changes. */
export const HAND_DRAFT_VERSION = 1;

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

const draftSchema = v.object({
  hand: handStateSchema,
  version: v.literal(HAND_DRAFT_VERSION),
});

export interface HandDraftPayload {
  hand: HandState;
  version: number;
}

export interface HandInputDraft {
  /** Writes a pending debounced value immediately. */
  flush(): void;
  set(next: HandState): void;
  value: Accessor<HandState>;
}

/**
 * Restores the draft saved under `rule`. A payload from another rule or a
 * stale schema version falls back to an empty hand instead of being migrated.
 */
export function createHandInputDraft(
  rule: RuleKind,
  storage?: StorageLike,
): HandInputDraft {
  const fallback = createHandState(rule, defaultRuleOptions());
  const persisted = createPersistentSignal(
    HAND_DRAFT_STORAGE_NAME,
    draftSchema,
    { hand: fallback, version: HAND_DRAFT_VERSION },
    { storage },
  );
  if (persisted.value().hand.rule !== rule) {
    persisted.set({ hand: fallback, version: HAND_DRAFT_VERSION });
  }
  return {
    flush: () => {
      persisted.flush();
    },
    set: next => {
      persisted.set({ hand: next, version: HAND_DRAFT_VERSION });
    },
    value: () => persisted.value().hand,
  };
}

/** 雀魂 rule preset; `RuleOptions` mirrors the scoring engine's switches. */
export function defaultRuleOptions(): RuleOptions {
  const preset = createRuleset({
    doubleYakuman: {
      daisuushii: true,
      junseiChuuren: true,
      kokushi13Wait: true,
      suuankouTanki: true,
    },
  });
  return {
    doubleWindPairFu: preset.doubleWindPairFu,
    doubleYakuman: { ...preset.doubleYakuman },
    kansaiChiitoitsu: preset.kansaiChiitoitsu,
    kazoeYakuman: preset.kazoeYakuman,
    kiriageMangan: preset.kiriageMangan,
    openPinfuMinimumFu: preset.openPinfuMinimumFu,
    openTanyao: preset.openTanyao,
  };
}
