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
import {
  RIICHI_STICK_VALUE,
  RULE_PLAYER_COUNT,
  type Session,
  type SessionPlayer,
  sessionPot,
} from '../../../store/sessions';
import { SEAT_LABELS } from '../input/hand';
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
): string | undefined {
  const sessionReason = sessionBlockReason(session, input.rule);
  if (sessionReason !== undefined) {
    return sessionReason;
  }
  const seats = sessionSeats(session);
  if (!seats.some(item => item.seat === winnerSeat)) {
    return `和了者 ${SEAT_LABELS[winnerSeat]} 不在该对局中。`;
  }
  const sticks = input.riichiSticks * RIICHI_STICK_VALUE;
  if (sticks > sessionPot(session)) {
    return `供托不足：需要取走 ${String(sticks)} 点，当前供托 ${String(sessionPot(session))} 点。`;
  }
  if (input.winMethod !== 'ron') {
    return undefined;
  }
  if (input.from === undefined) {
    return '荣和需要先在输入中选择放铳者。';
  }
  if (input.from === winnerSeat) {
    return '和了者不能是放铳者。';
  }
  if (!seats.some(item => item.seat === input.from)) {
    return `放铳者 ${SEAT_LABELS[input.from]} 不在该对局中。`;
  }
  return undefined;
}

/** Deterministic audit label, e.g. `東场 荣和 断幺九 30符2翻 2000点`. */
export function handRecordLabel(
  input: HandInput,
  interpretation: ScoreInterpretation,
): string {
  const limit = limitLabel(interpretation.limit);
  const yaku = interpretation.yaku
    .map(hit => YAKU_META[hit.name].ja)
    .join('、');
  const parts = [
    `${SEAT_LABELS[input.roundWind]}场`,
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

export function ruleName(rule: RuleKind): string {
  return rule === 'sanma' ? '三麻' : '四麻';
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
): string | undefined {
  if (session.rule !== rule) {
    return `该对局为${ruleName(session.rule)}，当前计算为${ruleName(rule)}。`;
  }
  const expected = RULE_PLAYER_COUNT[rule];
  if (session.players.length !== expected) {
    return `该对局有 ${String(session.players.length)} 名玩家，${ruleName(rule)}需要 ${String(expected)} 名。`;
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
