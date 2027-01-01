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

export type PotOutcome =
  | {
      kind: 'declarer' | 'leftover' | 'short';
      need: number;
      ok: false;
      pot: number;
    }
  | { ok: true; settlement: PotSettlement };

/** Riichi sticks one apply step adds so the pot can pay the hand. */
export interface PotSettlement {
  /** Declarer of each added stick, in declaration order. */
  added: Direction[];
  after: number;
  before: number;
}

export interface SessionSeat {
  player: SessionPlayer;
  seat: Direction;
}

/** Riichi declarer of one missing stick; `null` until chosen in the dialog. */
export type StickDeclarer = Direction | null;

/** Problem recording this hand into the session, or `undefined` when it fits. */
export function applyBlockReason(
  input: HandInput,
  session: Session,
  winnerSeat: Direction,
  locale: Locale,
  missingDeclarers: readonly StickDeclarer[] = [],
): string | undefined {
  return (
    applyHandBlockReason(input, session, winnerSeat, locale) ??
    potBlockReason(input, session, locale, missingDeclarers)
  );
}

/**
 * All hand-vs-session checks except the pot arithmetic, so a multi-winner
 * validate each hand separately and judge the pot once for the nearest
 * winner.
 */
export function applyHandBlockReason(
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
  roundNumber?: number,
): CalculatorHandDetail {
  return {
    ...roles,
    fu: interpretation.fu,
    han: interpretation.han,
    honba: input.honba,
    limit: interpretation.limit,
    points: interpretation.payment.totalReceipt,
    riichiSticks: input.riichiSticks,
    ...(roundNumber === undefined ? {} : { roundNumber }),
    roundWind: input.roundWind,
    source: 'calculator',
    winMethod: input.winMethod,
    yaku: interpretation.yaku.map(hit => hit.name),
  };
}

/**
 * Number of whole sticks the session pot is short for the hand; `undefined`
 * when manual entries left a pot that whole riichi sticks cannot fill.
 */
export function missingStickCount(
  input: HandInput,
  session: Session,
): number | undefined {
  const before = sessionPot(session);
  const need = input.riichiSticks * RIICHI_STICK_VALUE;
  if (need <= before) {
    return 0;
  }
  const missing = need - before;
  return missing % RIICHI_STICK_VALUE === 0
    ? missing / RIICHI_STICK_VALUE
    : undefined;
}

/**
 * Pot arithmetic for recording a hand. `missingDeclarers` names who declared
 * the sticks the session pot still lacks, one entry per missing stick.
 */
export function planPotSettlement(
  input: HandInput,
  session: Session,
  missingDeclarers: readonly StickDeclarer[],
): PotOutcome {
  const before = sessionPot(session);
  const need = input.riichiSticks * RIICHI_STICK_VALUE;
  // A win collects the whole pot; a hand that takes fewer sticks would leave
  // the rest behind as if it carried over to the next hand.
  if (before > need) {
    return { kind: 'leftover', need, ok: false, pot: before };
  }
  if (before === need) {
    return {
      ok: true,
      settlement: { added: [], after: 0, before },
    };
  }
  const count = missingStickCount(input, session);
  if (count === undefined) {
    return { kind: 'short', need, ok: false, pot: before };
  }
  if (count === 0) {
    return {
      ok: true,
      settlement: { added: [], after: before - need, before },
    };
  }
  const added: Direction[] = [];
  for (let index = 0; index < count; index += 1) {
    const declarer = missingDeclarers[index];
    if (declarer === undefined || declarer === null) {
      return { kind: 'declarer', need, ok: false, pot: before };
    }
    added.push(declarer);
  }
  return {
    ok: true,
    settlement: {
      added,
      after: before - need + count * RIICHI_STICK_VALUE,
      before,
    },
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

/** Pot-arithmetic block of recording a hand, or `undefined` when it settles. */
export function potBlockReason(
  input: HandInput,
  session: Session,
  locale: Locale,
  missingDeclarers: readonly StickDeclarer[] = [],
): string | undefined {
  const t = messagesFor(locale);
  const potOutcome = planPotSettlement(input, session, missingDeclarers);
  if (!potOutcome.ok) {
    if (potOutcome.kind === 'declarer') {
      return t.applyBlockPotDeclarer(potOutcome.need, potOutcome.pot);
    }
    if (potOutcome.kind === 'leftover') {
      return t.applyBlockPotLeftover(potOutcome.pot, input.riichiSticks);
    }
    return t.applyBlockPotShort(potOutcome.need, potOutcome.pot);
  }
  return undefined;
}

/**
 * Declarers of the sticks currently in the pot, oldest first; `undefined` stands
 * for sticks a manual entry added without naming a player. Hands and draws take
 * the oldest sticks first, matching the trailing-stick addition order below.
 */
export function potDeclarerIds(session: Session): (string | undefined)[] {
  const queue: (string | undefined)[] = [];
  for (const entry of session.entries) {
    if (entry.kind === 'riichi' && entry.potDelta > 0) {
      // A riichi entry has one payer, who may move several sticks at once, so
      // its negative delta names the declarer of every stick the entry added.
      const declarer = Object.entries(entry.deltas).find(
        ([, delta]) => delta < 0,
      )?.[0];
      const count = Math.ceil(entry.potDelta / RIICHI_STICK_VALUE);
      for (let index = 0; index < count; index += 1) {
        queue.push(declarer);
      }
      continue;
    }
    if (entry.potDelta < 0) {
      const count = Math.ceil(-entry.potDelta / RIICHI_STICK_VALUE);
      queue.splice(0, Math.min(count, queue.length));
      continue;
    }
    if (entry.potDelta > 0) {
      const count = Math.ceil(entry.potDelta / RIICHI_STICK_VALUE);
      for (let index = 0; index < count; index += 1) {
        queue.push(undefined);
      }
    }
  }
  return queue;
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
