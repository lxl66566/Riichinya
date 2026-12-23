/** Display labels for result entries: dora, fu notes and yaku names. */
import { limitMultiplier } from '../../../core/rules';
import type {
  DoraCount,
  RuleKind,
  ScoreInterpretation,
  WinMethod,
  YakuHit,
} from '../../../core/types';
import { YAKU_META } from '../../../core/yaku-catalog';
import type { Locale } from '../../../i18n/locale';
import { messagesFor, type DoraChipKey } from '../../../i18n/messages';
import { fuLabel } from '../../../i18n/terms';
import { limitLabel } from './limit';

export interface DoraChip {
  count: number;
  key: DoraChipKey;
  label: string;
}

export interface YakuBadge {
  /** Han badge text, or the yakuman tier for a yakuman hit. */
  han: string;
  multiplier: number;
  name: string;
}

/** 表/裏/赤 and, in sanma, 抜き北; zero counts included so the row never jumps. Yonma has no 抜き北, so its chip is omitted rather than shown at zero. */
export function doraChips(
  dora: DoraCount,
  locale: Locale,
  rule: RuleKind,
): DoraChip[] {
  const t = messagesFor(locale);
  const chips: DoraChip[] = [
    { count: dora.dora, key: 'dora', label: t.doraChip('dora') },
    { count: dora.ura, key: 'ura', label: t.doraChip('ura') },
    { count: dora.aka, key: 'aka', label: t.doraChip('aka') },
  ];
  if (rule === 'sanma') {
    chips.push({ count: dora.kita, key: 'kita', label: t.doraChip('kita') });
  }
  return chips;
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

/** True when any hit pays as a yakuman rather than by han. */
export function isYakumanInterpretation(
  interpretation: ScoreInterpretation,
): boolean {
  return interpretation.yaku.some(hit => hit.limit !== undefined);
}

/** Names plus the badge a yaku listing renders. */
export function yakuBadge(hit: YakuHit, locale: Locale): YakuBadge {
  const meta = YAKU_META[hit.name];
  const t = messagesFor(locale);
  return {
    han:
      hit.limit === undefined
        ? `${String(hit.han)}${t.hanUnit}`
        : (limitLabel(hit.limit, locale) ?? ''),
    multiplier: limitMultiplier(hit.limit),
    name: locale === 'ja' ? meta.ja : meta.zh,
  };
}
