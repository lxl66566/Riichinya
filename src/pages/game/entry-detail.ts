/**
 * Log labels rebuilt from a hand entry's structured `detail`. Entries keep
 * their stored `label` as a portable zh string; `detail` lets the log render
 * the same hand in the language of the UI.
 */
import { YAKU_META } from '../../core/yaku-catalog';
import type { Locale } from '../../i18n/locale';
import { messagesFor } from '../../i18n/messages';
import { limitLabel, seatLabel, winMethodLabel } from '../../i18n/terms';
import type { HandEntryDetail, SessionEntry } from '../../store/sessions';

/** Log label of one entry: localized from its detail, stored `label` otherwise. */
export function entryLogLabel(entry: SessionEntry, locale: Locale): string {
  return entry.detail === undefined
    ? entry.label
    : handDetailLabel(entry.detail, locale);
}

export function handDetailLabel(
  detail: HandEntryDetail,
  locale: Locale,
): string {
  const t = messagesFor(locale);
  const parts: string[] = [];
  if (detail.source === 'calculator') {
    // Both languages print the traditional wind glyph and the Japanese yaku
    // names, matching the labels the calculator has always stored.
    parts.push(
      `${seatLabel(detail.roundWind, 'ja')}${t.recordRoundSuffix}`,
      winMethodLabel(detail.winMethod, locale),
    );
    const yaku = detail.yaku.map(name => YAKU_META[name].ja).join('、');
    parts.push(yaku === '' ? t.copyNoYaku : yaku);
    parts.push(
      detail.limit === undefined
        ? t.fuHanCompact(detail.fu, detail.han)
        : limitLabel(detail.limit, locale),
    );
    if (detail.honba > 0) {
      parts.push(`${String(detail.honba)}${t.recordHonba}`);
    }
    parts.push(`${String(detail.points)}${t.pointUnit}`);
  } else {
    if (detail.roundText !== '') {
      parts.push(detail.roundText);
    }
    parts.push(
      detail.winMethod === 'ron'
        ? winMethodLabel('ron', locale)
        : detail.winnerIsDealer
          ? t.quickTsumoDealer
          : t.quickTsumoChild,
    );
    if (detail.fu !== undefined && detail.han !== undefined) {
      parts.push(t.fuHanCompact(detail.fu, detail.han));
    }
    if (detail.honba > 0) {
      parts.push(`${String(detail.honba)}${t.quickHonba}`);
    }
  }
  return parts.filter(part => part !== '').join(' ');
}

/** True when a hand record stores enough roles to be re-calculated in place. */
export function hasHandRoles(entry: SessionEntry): boolean {
  const detail = entry.detail;
  if (detail === undefined) {
    return false;
  }
  if (
    detail.dealerPlayerId === undefined ||
    detail.winnerPlayerId === undefined
  ) {
    return false;
  }
  return detail.winMethod !== 'ron' || detail.discarderPlayerId !== undefined;
}
