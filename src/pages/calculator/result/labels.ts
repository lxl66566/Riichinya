/** Display labels for result entries: dora, fu notes and yaku names. */
import { limitMultiplier } from '../../../core/rules';
import type {
  DoraCount,
  ScoreInterpretation,
  WinMethod,
  YakuHit,
} from '../../../core/types';
import { YAKU_META } from '../../../core/yaku-catalog';
import type { Locale } from '../../../i18n/locale';
import { messagesFor } from '../../../i18n/messages';
import { fuLabel } from '../../../i18n/terms';
import { limitLabel } from './limit';

export interface DoraChip {
  count: number;
  key: DoraChipKey;
  label: string;
}

export type DoraChipKey = 'aka' | 'dora' | 'kita' | 'ura';

/** Chinese method names used in stored record labels. */
export const METHOD_NAMES: Record<WinMethod, string> = {
  ron: '荣和',
  tsumo: '自摸',
};

export interface YakuBadge {
  /** Han badge text, or the yakuman tier for a yakuman hit. */
  han: string;
  multiplier: number;
  name: string;
}

/** 表/裏/赤/抜き北 in a fixed order, zero counts included so the row never jumps. */
export function doraChips(dora: DoraCount, locale: Locale): DoraChip[] {
  const t = messagesFor(locale);
  return [
    { count: dora.dora, key: 'dora', label: t.doraChip('dora') },
    { count: dora.ura, key: 'ura', label: t.doraChip('ura') },
    { count: dora.aka, key: 'aka', label: t.doraChip('aka') },
    { count: dora.kita, key: 'kita', label: t.doraChip('kita') },
  ];
}

/** Fixed-total fu cases, which the engine reports as a single row. */
export function fixedFuNotes(
  interpretation: ScoreInterpretation,
  winMethod: WinMethod,
  locale: Locale,
): string[] {
  const t = messagesFor(locale);
  const names = new Set(interpretation.yaku.map(hit => hit.name));
  const notes: string[] = [];
  if (names.has('chiitoitsu')) {
    notes.push(t.fuNoteChiitoitsu);
  }
  if (names.has('pinfu') && winMethod === 'tsumo') {
    notes.push(t.fuNotePinfuTsumo);
  }
  if (
    notes.length === 0 &&
    interpretation.fu === 30 &&
    interpretation.rawFu === 20
  ) {
    notes.push(t.fuNoteOpenPinfu);
  }
  return notes;
}

/** Fu rows as displayed; the 七対子 row is a fixed total, not an addition. */
export function fuEntryText(
  interpretation: ScoreInterpretation,
  locale: Locale,
): { label: string; value: string }[] {
  return interpretation.fuEntries.map(entry => ({
    label: fuLabel(entry.reason, locale),
    value:
      entry.reason === 'chiitoitsu'
        ? String(entry.value)
        : `+${String(entry.value)}`,
  }));
}

/** Names plus the badge a yaku listing renders. */
export function yakuBadge(hit: YakuHit, locale: Locale): YakuBadge {
  const meta = YAKU_META[hit.name];
  return {
    han:
      hit.limit === undefined
        ? `${String(hit.han)}翻`
        : (limitLabel(hit.limit, locale) ?? ''),
    multiplier: limitMultiplier(hit.limit),
    name: locale === 'ja' ? meta.ja : meta.zh,
  };
}
