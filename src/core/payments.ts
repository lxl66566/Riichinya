import { seatsFor } from './rules';
import type {
  Direction,
  Payment,
  RuleKind,
  ScoreInterpretation,
  SeatDeltas,
  WinMethod,
} from './types';

/** Points one declared riichi stick puts into the pot and pays to the winner. */
export const RIICHI_STICK_VALUE = 1000;

/** Honba paid by the discarder of a ron win, per honba. */
const RON_HONBA: Record<RuleKind, number> = { sanma: 200, yonma: 300 };

/** Honba paid by every payer of a tsumo win, per honba. */
const TSUMO_HONBA = 100;

export interface RonPaymentOptions {
  basicPoints: number;
  from: Direction;
  honba: number;
  riichiSticks: number;
  rule: RuleKind;
  winnerSeat: Direction;
}

export interface TsumoPaymentOptions {
  basicPoints: number;
  honba: number;
  riichiSticks: number;
  rule: RuleKind;
  winnerSeat: Direction;
}

/**
 * Per-seat score deltas for a scored hand. The riichi stick pot is credited to
 * the winner here because each stick was already deducted when it was declared,
 * so a single hand's deltas do not sum to zero when sticks are involved.
 */
export function applyPayment(
  interpretation: ScoreInterpretation,
  winnerSeat: Direction,
  rule: RuleKind,
): SeatDeltas {
  const { payment } = interpretation;
  const deltas: SeatDeltas = { east: 0, north: 0, south: 0, west: 0 };
  deltas[winnerSeat] += payment.totalReceipt;
  if (payment.kind === 'ron' && payment.ron) {
    deltas[payment.ron.from] -= payment.ron.amount;
    return deltas;
  }
  if (payment.tsumo) {
    for (const seat of seatsFor(rule)) {
      if (seat === winnerSeat) continue;
      const amount =
        seat === 'east'
          ? payment.tsumo.fromDealer
          : payment.tsumo.fromEachNonDealer;
      deltas[seat] -= amount;
    }
  }
  return deltas;
}

/** Dealer pays 6x base, a child 4x base; honba goes on top of the rounded amount. */
export function computeRonPayment(options: RonPaymentOptions): Payment {
  const { basicPoints, from, honba, riichiSticks, rule, winnerSeat } = options;
  const multiplier = winnerSeat === 'east' ? 6 : 4;
  const amount =
    roundUpToHundred(multiplier * basicPoints) + honbaBonus(rule, 'ron', honba);
  return {
    fromPlayers: amount,
    kind: 'ron',
    riichiStickBonus: stickBonus(riichiSticks),
    ron: { amount, from },
    totalReceipt: amount + stickBonus(riichiSticks),
  };
}

/**
 * Dealer winner: every other player pays 2x base. Child winner: the dealer pays
 * 2x base and every other child 1x base. Sanma therefore has two payers, one of
 * them the dealer unless the winner is the dealer. `fromDealer` is zero when
 * the winner is the dealer, since the dealer then never pays.
 */
export function computeTsumoPayment(options: TsumoPaymentOptions): Payment {
  const { basicPoints, honba, riichiSticks, rule, winnerSeat } = options;
  const bonus = honbaBonus(rule, 'tsumo', honba);
  const dealerAmount = roundUpToHundred(2 * basicPoints) + bonus;
  const childAmount = roundUpToHundred(basicPoints) + bonus;
  const winnerIsDealer = winnerSeat === 'east';
  const fromDealer = winnerIsDealer ? 0 : dealerAmount;
  const fromEachNonDealer = winnerIsDealer ? dealerAmount : childAmount;
  const fromPlayers = seatsFor(rule)
    .filter(seat => seat !== winnerSeat)
    .reduce(
      (total, seat) =>
        total + (seat === 'east' ? fromDealer : fromEachNonDealer),
      0,
    );
  return {
    fromPlayers,
    kind: 'tsumo',
    riichiStickBonus: stickBonus(riichiSticks),
    totalReceipt: fromPlayers + stickBonus(riichiSticks),
    tsumo: { fromDealer, fromEachNonDealer },
  };
}

/**
 * Honba portion of a payment: the whole surcharge of a ron discarder, or one
 * tsumo payer's share.
 */
export function honbaBonus(
  rule: RuleKind,
  winMethod: WinMethod,
  honba: number,
): number {
  return (winMethod === 'ron' ? RON_HONBA[rule] : TSUMO_HONBA) * honba;
}

/** Individual payments are rounded up to the next 100. */
export function roundUpToHundred(value: number): number {
  return Math.ceil(value / 100) * 100;
}

function stickBonus(riichiSticks: number): number {
  return riichiSticks * RIICHI_STICK_VALUE;
}
