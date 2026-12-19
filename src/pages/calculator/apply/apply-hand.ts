/**
 * Calculator-to-session bridge. Seats follow `Session.players` order, which is
 * the turn order used by the scorekeeper.
 */
import { applyPayment } from '../../../core/payments';
import type {
  Direction,
  HandInput,
  RuleKind,
  ScoreInterpretation,
  SeatDeltas,
} from '../../../core/types';
import type { Locale } from '../../../i18n/locale';
import { messagesFor } from '../../../i18n/messages';
import { seatLabel } from '../../../i18n/terms';
import {
  RIICHI_STICK_VALUE,
  RULE_PLAYER_COUNT,
  type Session,
  type SessionPlayer,
  sessionPot,
  sessionSeatList,
  type CalculatorHandDetail,
} from '../../../store/sessions';

/** Seat roles stored beside a hand so it can be re-mapped after a miss. */
export interface HandRecordRoles {
  dealerPlayerId?: string;
  discarderPlayerId?: string;
  winnerPlayerId?: string;
}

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
  // The calculator payment was derived from its own seat and round values, so a
  // mismatch would record either the wrong dealer split or the wrong yaku.
  if (winnerSeat !== input.seatWind) {
    return t.applyBlockSeatWind(
      seatLabel(winnerSeat, locale),
      seatLabel(input.seatWind, locale),
    );
  }
  if (session.roundWind !== input.roundWind) {
    return t.applyBlockRoundWind(
      seatLabel(session.roundWind, locale),
      seatLabel(input.roundWind, locale),
    );
  }
  if (session.honba !== input.honba) {
    return t.applyBlockHonba(session.honba, input.honba);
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

/** Structured record of a scored hand, so the log can render it per locale. */
export function handRecordDetail(
  input: HandInput,
  interpretation: ScoreInterpretation,
  roles: HandRecordRoles = {},
): CalculatorHandDetail {
  return {
    ...roles,
    fu: interpretation.fu,
    han: interpretation.han,
    honba: input.honba,
    limit: interpretation.limit,
    points: interpretation.payment.totalReceipt,
    riichiSticks: input.riichiSticks,
    roundWind: input.roundWind,
    source: 'calculator',
    winMethod: input.winMethod,
    yaku: interpretation.yaku.map(hit => hit.name),
  };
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

/** Session players zipped with the seats derived from the current dealer. */
export function sessionSeats(session: Session): SessionSeat[] {
  return sessionSeatList(session).map(item => ({
    player: item.player,
    seat: item.direction,
  }));
}
