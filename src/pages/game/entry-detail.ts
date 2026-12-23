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
import { formatPoints } from './deltas';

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
  players: readonly SessionPlayer[] = [],
): string {
  const t = messagesFor(locale);
  const parts: string[] = [];
  const winner = playerNameOf(players, detail.winnerPlayerId);
  if (detail.source === 'calculator') {
    parts.push(
      detail.roundNumber === undefined
        ? `${seatLabel(detail.roundWind, locale)}${t.recordRoundSuffix}`
        : `${seatLabel(detail.roundWind, locale)}${String(detail.roundNumber)}局`,
    );
    if (winner !== undefined) {
      parts.push(winner);
    }
    parts.push(winMethodLabel(detail.winMethod, locale));
    const yaku = detail.yaku.map(name => YAKU_META[name][locale]).join('、');
    parts.push(yaku === '' ? t.copyNoYaku : yaku);
    parts.push(
      detail.limit === undefined
        ? t.fuHan(detail.fu, detail.han)
        : limitLabel(detail.limit, locale),
    );
    if (detail.honba > 0) {
      parts.push(`${String(detail.honba)}${t.recordHonba}`);
    }
    parts.push(`${formatPoints(detail.points)}${t.pointUnit}`);
  } else {
    if (detail.roundText !== '') {
      parts.push(detail.roundText);
    }
    if (winner !== undefined) {
      parts.push(winner);
    }
    parts.push(
      detail.winMethod === 'ron'
        ? winMethodLabel('ron', locale)
        : detail.winnerIsDealer
          ? t.quickTsumoDealer
          : t.quickTsumoChild,
    );
    if (detail.fu !== undefined && detail.han !== undefined) {
      parts.push(t.fuHan(detail.fu, detail.han));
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
  // Manual entries without a detail keep their stored label, as do legacy
  // calculator details without roundNumber. Quick details keep their free-text
  // round; both hand variants add the winner name only when its player id
  // still resolves.
  if (detail.source === 'calculator') {
    return detail.roundNumber === undefined
      ? fallback
      : handDetailLabel(detail, locale, players);
  }
  if (detail.source === 'quick') {
    return handDetailLabel(detail, locale, players);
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
