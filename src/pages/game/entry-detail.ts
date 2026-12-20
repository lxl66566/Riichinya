/**
 * Log labels rebuilt from structured entry details. Entries keep their stored
 * `label` as a portable zh string; `detail` lets the log render the same entry
 * in the language of the UI and with current player names.
 */
import { YAKU_META } from '../../core/yaku-catalog';
import type { Locale } from '../../i18n/locale';
import { messagesFor } from '../../i18n/messages';
import { limitLabel, seatLabel, winMethodLabel } from '../../i18n/terms';
import type {
  EntryDetail,
  HandEntryDetail,
  SessionEntry,
  SessionPlayer,
} from '../../store/sessions';

/** Label of a score correction, e.g. `修正 · 甲`. */
export function adjustEntryLabel(playerName: string, locale: Locale): string {
  return messagesFor(locale).correctionEntryLabel(playerName);
}

/** Log label of one entry: localized from its detail, stored `label` otherwise. */
export function entryLogLabel(
  entry: SessionEntry,
  locale: Locale,
  players: readonly SessionPlayer[] = [],
): string {
  return entry.detail === undefined
    ? entry.label
    : entryDetailLabel(entry.detail, entry.label, locale, players);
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
  if (
    detail === undefined ||
    (detail.source !== 'calculator' && detail.source !== 'quick')
  ) {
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

/** Label of a riichi declaration, e.g. `立直 · 甲`. */
export function riichiEntryLabel(playerName: string, locale: Locale): string {
  return `${messagesFor(locale).riichi} · ${playerName}`;
}

function entryDetailLabel(
  detail: EntryDetail,
  fallback: string,
  locale: Locale,
  players: readonly SessionPlayer[],
): string {
  if (detail.source === 'calculator' || detail.source === 'quick') {
    return handDetailLabel(detail, locale);
  }
  if (detail.source === 'riichi') {
    const name = playerNameOf(players, detail.declarerPlayerId);
    return name === undefined ? fallback : riichiEntryLabel(name, locale);
  }
  const name = playerNameOf(players, detail.playerId);
  return name === undefined ? fallback : adjustEntryLabel(name, locale);
}

function playerNameOf(
  players: readonly SessionPlayer[],
  playerId: string | undefined,
): string | undefined {
  return playerId === undefined
    ? undefined
    : players.find(player => player.id === playerId)?.name;
}
