/**
 * Calculator-to-session bridge. Seats follow `Session.players` order, which is
 * the turn order used by the scorekeeper.
 */
import { applyPayment } from '../../../core/payments';
import { seatsFor } from '../../../core/rules';
import type {
  Direction,
  HandInput,
  RuleKind,
  ScoreInterpretation,
  SeatDeltas,
} from '../../../core/types';
import { YAKU_META } from '../../../core/yaku-catalog';
import type { Locale } from '../../../i18n/locale';
import { messagesFor } from '../../../i18n/messages';
import { seatLabel } from '../../../i18n/terms';
import {
  RIICHI_STICK_VALUE,
  RULE_PLAYER_COUNT,
  type Session,
  type SessionPlayer,
  sessionPot,
} from '../../../store/sessions';
import { METHOD_NAMES } from '../result/labels';
import { limitLabel } from '../result/limit';

export interface SessionSeat {
  player: SessionPlayer;
  seat: Direction;
}

/** Combined rule/seat check shown before the record button. */
export function applyBlockReason(
  input: HandInput,
  session: Session,
  winnerSeat: Direction,
  locale: Locale,
): string | undefined {
  const t = messagesFor(locale);
  const sessionReason = sessionBlockReason(session, input.rule, locale);
  if (sessionReason !== undefined) {
    return sessionReason;
  }
  const seats = sessionSeats(session);
  if (!seats.some(item => item.seat === winnerSeat)) {
    return t.applyBlockWinnerMissing(seatLabel(winnerSeat, locale));
  }
  const sticks = input.riichiSticks * RIICHI_STICK_VALUE;
  if (sticks > sessionPot(session)) {
    return t.applyBlockPotShort(sticks, sessionPot(session));
  }
  if (input.winMethod !== 'ron') {
    return undefined;
  }
  if (input.from === undefined) {
    return t.applyBlockNeedsDiscarder;
  }
  if (input.from === winnerSeat) {
    return t.applyBlockWinnerIsDiscarder;
  }
  if (!seats.some(item => item.seat === input.from)) {
    return t.applyBlockDiscarderMissing(seatLabel(input.from, locale));
  }
  return undefined;
}

/** Deterministic audit label, e.g. `東场 荣和 断幺九 30符2翻 2000点`. */
export function handRecordLabel(
  input: HandInput,
  interpretation: ScoreInterpretation,
): string {
  const limit = limitLabel(interpretation.limit, 'zh');
  const yaku = interpretation.yaku
    .map(hit => YAKU_META[hit.name].ja)
    .join('、');
  const parts = [
    `${seatLabel(input.roundWind, 'ja')}场`,
    METHOD_NAMES[input.winMethod],
    yaku === '' ? '无役' : yaku,
    limit ?? `${String(interpretation.fu)}符${String(interpretation.han)}翻`,
    input.honba > 0 ? `${String(input.honba)}本场` : '',
    `${String(interpretation.payment.totalReceipt)}点`,
  ];
  return parts.filter(part => part !== '').join(' ');
}

/** Maps seat deltas onto session player ids, covering every player. */
export function playerDeltas(
  session: Session,
  deltas: SeatDeltas,
): Record<string, number> {
  return Object.fromEntries(
    sessionSeats(session).map(item => [item.player.id, deltas[item.seat]]),
  );
}

export function ruleName(rule: RuleKind, locale: Locale): string {
  return messagesFor(locale).ruleName(rule);
}

/** Seat deltas of the hand; the winner collects the receipt and stick pot. */
export function seatDeltasForHand(
  interpretation: ScoreInterpretation,
  winnerSeat: Direction,
  rule: RuleKind,
): SeatDeltas {
  return applyPayment(interpretation, winnerSeat, rule);
}

/** Problem recording this hand into the session, or `undefined` when it fits. */
export function sessionBlockReason(
  session: Session,
  rule: RuleKind,
  locale: Locale,
): string | undefined {
  const t = messagesFor(locale);
  if (session.rule !== rule) {
    return t.applyBlockRuleMismatch(
      ruleName(session.rule, locale),
      ruleName(rule, locale),
    );
  }
  const expected = RULE_PLAYER_COUNT[rule];
  if (session.players.length !== expected) {
    return t.applyBlockPlayerCount(session.players.length, expected);
  }
  return undefined;
}

/** Session players zipped with the seats of their rule kind. */
export function sessionSeats(session: Session): SessionSeat[] {
  return seatsFor(session.rule).flatMap((seat, index) => {
    const player = session.players[index];
    return player === undefined ? [] : [{ player, seat }];
  });
}
