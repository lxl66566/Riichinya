/** Display labels for result entries: yaku, waits, dora and fixed-fu notes. */
import type { WaitType } from 'riichi-score';

import { fuLabel } from '../../../core/fu-table';
import { limitMultiplier } from '../../../core/rules';
import type {
  DoraCount,
  ScoreInterpretation,
  WinMethod,
  YakuHit,
} from '../../../core/types';
import { YAKU_META } from '../../../core/yaku-catalog';
import { limitLabel } from './limit';

export interface DoraChip {
  count: number;
  key: DoraChipKey;
  label: string;
}

export type DoraChipKey = 'aka' | 'dora' | 'kita' | 'ura';

export const METHOD_LABELS: Record<WinMethod, string> = {
  ron: 'ロン',
  tsumo: 'ツモ',
};

/** Chinese method names used in stored record labels. */
export const METHOD_NAMES: Record<WinMethod, string> = {
  ron: '荣和',
  tsumo: '自摸',
};

export const WAIT_LABELS: Record<WaitType, string> = {
  kanchan: '嵌張',
  'kokushi-single': '国士',
  'kokushi-wide': '国士',
  penchan: '辺張',
  ryanmen: '両面',
  shanpon: '双碰',
  tanki: '単騎',
};

export interface YakuBadge {
  /** Han badge text, or the yakuman tier for a yakuman hit. */
  han: string;
  ja: string;
  /** 1 for 役满, 2 for 二倍役满, 0 for an ordinary yaku. */
  multiplier: number;
  zh: string;
}

/** 表/裏/赤/抜き北 in a fixed order, zero counts included so the row never jumps. */
export function doraChips(dora: DoraCount): DoraChip[] {
  return [
    { count: dora.dora, key: 'dora', label: '表' },
    { count: dora.ura, key: 'ura', label: '裏' },
    { count: dora.aka, key: 'aka', label: '赤' },
    { count: dora.kita, key: 'kita', label: '抜き北' },
  ];
}

/** Fixed-total fu cases, which the engine reports as a single row. */
export function fixedFuNotes(
  interpretation: ScoreInterpretation,
  winMethod: WinMethod,
): string[] {
  const names = new Set(interpretation.yaku.map(hit => hit.name));
  const notes: string[] = [];
  if (names.has('chiitoitsu')) {
    notes.push('七対子固定 25 符，不进位');
  }
  if (names.has('pinfu') && winMethod === 'tsumo') {
    notes.push('平和自摸固定 20 符');
  }
  if (
    notes.length === 0 &&
    interpretation.fu === 30 &&
    interpretation.rawFu === 20
  ) {
    notes.push('食い平和形固定 30 符');
  }
  return notes;
}

/** Fu rows as displayed; the 七対子 row is a fixed total, not an addition. */
export function fuEntryText(
  interpretation: ScoreInterpretation,
): { label: string; value: string }[] {
  return interpretation.fuEntries.map(entry => ({
    label: fuLabel(entry.reason),
    value:
      entry.reason === 'chiitoitsu'
        ? String(entry.value)
        : `+${String(entry.value)}`,
  }));
}

/** Names plus the badge a yaku listing renders. */
export function yakuBadge(hit: YakuHit): YakuBadge {
  const meta = YAKU_META[hit.name];
  const multiplier = limitMultiplier(hit.limit);
  return {
    han:
      hit.limit === undefined
        ? `${String(hit.han)}翻`
        : (limitLabel(hit.limit) ?? ''),
    ja: meta.ja,
    multiplier,
    zh: meta.zh,
  };
}
