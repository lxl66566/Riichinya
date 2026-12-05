/**
 * Quick-hand arithmetic for the scorekeeper. Base points, limit tiers, rounding,
 * honba and the riichi stick pot all come from the scoring engine; this module
 * maps session seat indices onto engine seats and converts the engine's
 * direction-keyed deltas back into `Session.players` order. Labels stay here
 * because the engine has no notion of round markers.
 */
import {
  applyPayment,
  computeRonPayment,
  computeTsumoPayment,
} from '../../core/payments';
import {
  basicPointsFor,
  ruleOptionsFor,
  seatCount,
  seatsFor,
  YAKUMAN_HAN,
} from '../../core/rules';
import type {
  Direction,
  RuleKind,
  ScoreInterpretation,
  WinMethod,
} from '../../core/types';
import { RIICHI_STICK_VALUE } from '../../store/sessions';

/** 13 han is one yakuman and 26 is two; the quick table tops out there. */
export const MAX_QUICK_HAN = YAKUMAN_HAN * 2;

export interface HandLabelInput {
  dealerSeat: number;
  fu?: number;
  han?: number;
  honba: number;
  /** Round marker such as 東1局; omitted when blank. */
  round?: string;
  winMethod: WinMethod;
  winnerSeat: number;
}

export interface HanFuBase {
  dealerSeat: number;
  fu: number;
  han: number;
  honba: number;
  riichiSticks: number;
  rule: RuleKind;
  winnerSeat: number;
}

export type HanFuPaymentInput = RonPaymentInput | TsumoPaymentInput;

export interface ManualPaymentInput {
  /** Amount each non-winner payer hands over; the winner slot must be 0. */
  payments: readonly number[];
  playerCount: number;
  riichiSticks: number;
  winnerSeat: number;
}

export interface RonPaymentInput extends HanFuBase {
  discarderSeat: number;
  winMethod: 'ron';
}

export interface TsumoPaymentInput extends HanFuBase {
  winMethod: 'tsumo';
}

/** Rejects a stick count the pot cannot pay; the hand entry credits them back. */
export function assertPotCovers(riichiSticks: number, pot: number): void {
  assertCount(riichiSticks, 'riichiSticks');
  const needed = riichiSticks * RIICHI_STICK_VALUE;
  if (needed > pot) {
    throw new RangeError(
      `供托不足：需取走 ${String(needed)} 点，当前供托 ${String(pot)} 点`,
    );
  }
}

/** Audit label, e.g. `東1局 荣和 30符3翻` or `亲家自摸 40符4翻 2本場`. */
export function handLabel(input: HandLabelInput): string {
  const round = input.round?.trim() ?? '';
  const win =
    input.winMethod === 'ron'
      ? '荣和'
      : input.winnerSeat === input.dealerSeat
        ? '亲家自摸'
        : '闲家自摸';
  const parts = [round, win];
  if (input.fu !== undefined && input.han !== undefined) {
    parts.push(`${String(input.fu)}符${String(input.han)}翻`);
  }
  if (input.honba > 0) {
    parts.push(`${String(input.honba)}本場`);
  }
  return parts.filter(part => part !== '').join(' ');
}

/** Deltas from the han/fu table, including honba and the riichi stick pot. */
export function hanFuDeltas(input: HanFuPaymentInput): number[] {
  assertHanFuInput(input);
  const winnerSeat = directionForSeat(
    input.rule,
    input.dealerSeat,
    input.winnerSeat,
  );
  const common = {
    basicPoints: basicPointsFor(
      input.han,
      input.fu,
      yakumanMultiplierFor(input.han),
      ruleOptionsFor(input.rule),
    ),
    honba: input.honba,
    riichiSticks: input.riichiSticks,
    rule: input.rule,
    winnerSeat,
  };
  const payment =
    input.winMethod === 'ron'
      ? computeRonPayment({
          ...common,
          from: directionForSeat(
            input.rule,
            input.dealerSeat,
            input.discarderSeat,
          ),
        })
      : computeTsumoPayment(common);
  const engineDeltas = applyPayment(
    paymentOnly(payment),
    winnerSeat,
    input.rule,
  );
  return seatsFor(input.rule).map(
    (_, seat) =>
      engineDeltas[directionForSeat(input.rule, input.dealerSeat, seat)],
  );
}

/** Deltas from directly entered payer amounts; the winner collects the sum. */
export function manualDeltas(input: ManualPaymentInput): number[] {
  assertManualInput(input);
  const deltas = Array.from({ length: input.playerCount }, () => 0);
  let received = 0;
  for (let seat = 0; seat < input.playerCount; seat += 1) {
    if (seat === input.winnerSeat) {
      continue;
    }
    const payment = input.payments[seat] ?? 0;
    deltas[seat] = 0 - payment;
    received += payment;
  }
  deltas[input.winnerSeat] = received + input.riichiSticks * RIICHI_STICK_VALUE;
  return deltas;
}

/** Maps seat-indexed deltas onto player ids; every player gets a key. */
export function toPlayerDeltas(
  playerIds: readonly string[],
  seatDeltas: readonly number[],
): Record<string, number> {
  if (playerIds.length !== seatDeltas.length) {
    throw new RangeError(
      `expected ${String(playerIds.length)} deltas, got ${String(seatDeltas.length)}`,
    );
  }
  const deltas: Record<string, number> = {};
  playerIds.forEach((id, seat) => {
    deltas[id] = seatDeltas[seat] ?? 0;
  });
  return deltas;
}

function assertCount(value: number, name: string): void {
  if (!Number.isInteger(value) || value < 0) {
    throw new RangeError(`${name} out of range: ${String(value)}`);
  }
}

function assertHanFuInput(input: HanFuPaymentInput): void {
  const count = seatCount(input.rule);
  assertSeats(count, input.winnerSeat, 'winner');
  assertSeats(count, input.dealerSeat, 'dealer');
  if (!Number.isInteger(input.fu) || input.fu < 20 || input.fu > 110) {
    throw new RangeError(`fu out of range: ${String(input.fu)}`);
  }
  if (
    !Number.isInteger(input.han) ||
    input.han < 1 ||
    input.han > MAX_QUICK_HAN
  ) {
    throw new RangeError(`han out of range: ${String(input.han)}`);
  }
  assertCount(input.honba, 'honba');
  assertCount(input.riichiSticks, 'riichiSticks');
  if (input.winMethod === 'ron') {
    assertSeats(count, input.discarderSeat, 'discarder');
    if (input.discarderSeat === input.winnerSeat) {
      throw new RangeError('the winner cannot discard the winning tile');
    }
  }
}

function assertManualInput(input: ManualPaymentInput): void {
  assertSeats(input.playerCount, input.winnerSeat, 'winner');
  assertCount(input.riichiSticks, 'riichiSticks');
  if (input.payments.length !== input.playerCount) {
    throw new RangeError(
      `expected ${String(input.playerCount)} payments, got ${String(input.payments.length)}`,
    );
  }
  let received = 0;
  for (const [seat, payment] of input.payments.entries()) {
    if (!Number.isInteger(payment) || payment < 0) {
      throw new RangeError(`payment out of range: ${String(payment)}`);
    }
    if (seat === input.winnerSeat) {
      if (payment !== 0) {
        throw new RangeError('the winner does not pay points');
      }
      continue;
    }
    received += payment;
  }
  if (received === 0) {
    throw new RangeError('enter at least one payment');
  }
}

function assertSeats(playerCount: number, seat: number, name: string): void {
  if (!Number.isInteger(seat) || seat < 0 || seat >= playerCount) {
    throw new RangeError(`${name} seat out of range: ${String(seat)}`);
  }
}

/**
 * Engine seat of a table position, rotating so the chosen dealer is east. The
 * payment builders only distinguish the dealer from the other players.
 */
function directionForSeat(
  rule: RuleKind,
  dealerSeat: number,
  seat: number,
): Direction {
  const seats = seatsFor(rule);
  const direction = seats[(seat - dealerSeat + seats.length) % seats.length];
  if (!direction) {
    throw new RangeError(`seat out of range: ${String(seat)}`);
  }
  return direction;
}

/** `applyPayment` reads only `payment`; the rest is a type-complete stub. */
function paymentOnly(
  payment: ScoreInterpretation['payment'],
): ScoreInterpretation {
  return {
    basicPoints: 0,
    dora: { aka: 0, dora: 0, kita: 0, total: 0, ura: 0 },
    fu: 0,
    fuEntries: [],
    han: 0,
    isStandardHand: false,
    payment,
    rawFu: 0,
    waitType: 'tanki',
    yaku: [],
    yakuHan: 0,
  };
}

/** A 13-han entry is a yakuman; 26 han doubles it. */
function yakumanMultiplierFor(han: number): number {
  return han >= YAKUMAN_HAN ? Math.floor(han / YAKUMAN_HAN) : 0;
}
