/**
 * Quick-hand arithmetic for the scorekeeper. Base points, limit tiers, rounding,
 * honba and the riichi stick pot all come from the scoring engine; this module
 * maps session seat indices onto engine seats and converts the engine's
 * direction-keyed deltas back into `Session.players` order. Hand details stay
 * here because the engine has no notion of round markers.
 */
import {
  applyPayment,
  computeRonPayment,
  computeTsumoPayment,
} from '../../core/payments';
import {
  basicPointsFor,
  limitBase,
  ruleOptionsFor,
  seatCount,
  seatsFor,
  YAKUMAN_HAN,
} from '../../core/rules';
import type {
  Direction,
  LimitId,
  RuleKind,
  ScoreInterpretation,
  WinMethod,
} from '../../core/types';
import { RIICHI_STICK_VALUE, type QuickHandDetail } from '../../store/sessions';

/** 13 han is one yakuman; 26 is the largest count the quick table accepts. */
export const MAX_QUICK_HAN = YAKUMAN_HAN * 2;

export interface HandLabelInput {
  dealerPlayerId?: string;
  dealerSeat: number;
  discarderPlayerId?: string;
  fu?: number;
  han?: number;
  honba: number;
  riichiSticks?: number;
  /** Round marker such as 東1局; omitted when blank. */
  round?: string;
  winMethod: WinMethod;
  winnerPlayerId?: string;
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

/** Input problem the quick-hand form reports to the UI in its own language. */
export type QuickHandIssue =
  | { code: 'noPayment' }
  | { code: 'paymentNegative' }
  | { code: 'potShort'; need: number; pot: number };

export interface RonPaymentInput extends HanFuBase {
  discarderSeat: number;
  winMethod: 'ron';
}

/** Stored calculator hand edited in the quick dialog; keeps its original tier. */
export type StoredHanFuInput = HanFuBase &
  ({ discarderSeat: number; winMethod: 'ron' } | { winMethod: 'tsumo' }) & {
    limit?: LimitId;
  };

export interface TsumoPaymentInput extends HanFuBase {
  winMethod: 'tsumo';
}

type PaymentSeats = HanFuBase &
  ({ discarderSeat: number; winMethod: 'ron' } | { winMethod: 'tsumo' });

/** Carries a typed `issue` so the dialog can render localized copy. */
export class QuickHandError extends Error {
  readonly issue: QuickHandIssue;

  constructor(issue: QuickHandIssue) {
    super(`quick hand rejected: ${JSON.stringify(issue)}`);
    this.issue = issue;
    this.name = 'QuickHandError';
  }
}

/**
 * Rejects a stick count the pot cannot pay; the hand entry credits them back.
 * This is the quick dialog's typed underflow precondition; the store owns the
 * hand take-all-pot invariant through `entryWriteFailures`.
 */
export function assertPotCovers(riichiSticks: number, pot: number): void {
  assertCount(riichiSticks, 'riichiSticks');
  const needed = riichiSticks * RIICHI_STICK_VALUE;
  if (needed > pot) {
    throw new QuickHandError({ code: 'potShort', need: needed, pot });
  }
}

/** Structured record of the same hand, so the log can render it per locale. */
export function handDetail(input: HandLabelInput): QuickHandDetail {
  return {
    honba: input.honba,
    roundText: input.round?.trim() ?? '',
    source: 'quick',
    winMethod: input.winMethod,
    winnerIsDealer: input.winnerSeat === input.dealerSeat,
    ...(input.dealerPlayerId === undefined
      ? {}
      : { dealerPlayerId: input.dealerPlayerId }),
    ...(input.discarderPlayerId === undefined
      ? {}
      : { discarderPlayerId: input.discarderPlayerId }),
    ...(input.riichiSticks === undefined
      ? {}
      : { riichiSticks: input.riichiSticks }),
    ...(input.winnerPlayerId === undefined
      ? {}
      : { winnerPlayerId: input.winnerPlayerId }),
    ...(input.fu !== undefined && input.han !== undefined
      ? { fu: input.fu, han: input.han }
      : {}),
  };
}

/** Deltas from the han/fu table, including honba and the riichi stick pot. */
export function hanFuDeltas(input: HanFuPaymentInput): number[] {
  assertHanFuInput(input);
  return paymentDeltas(
    input,
    // Kazoe yakuman counts 13 or more han as a single yakuman, as the
    // calculator and README do; stacked yakuman need explicit yaku tiers.
    basicPointsFor(input.han, input.fu, 0, ruleOptionsFor(input.rule)),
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

/**
 * Deltas for a stored calculator hand edited in the quick dialog. The stored
 * limit tier and unchanged fu/han decide base points, so the han-only cap and
 * quick table bounds do not apply.
 */
export function storedHandDeltas(input: StoredHanFuInput): number[] {
  assertStoredHanFuInput(input);
  const basicPoints =
    limitBase(input.limit) ??
    basicPointsFor(input.han, input.fu, 0, ruleOptionsFor(input.rule));
  return paymentDeltas(input, basicPoints);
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
  assertPaymentSeats(input);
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
      throw new QuickHandError({ code: 'paymentNegative' });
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
    throw new QuickHandError({ code: 'noPayment' });
  }
}

function assertPaymentSeats(input: PaymentSeats): void {
  const count = seatCount(input.rule);
  assertSeats(count, input.winnerSeat, 'winner');
  assertSeats(count, input.dealerSeat, 'dealer');
  assertCount(input.honba, 'honba');
  assertCount(input.riichiSticks, 'riichiSticks');
  if (input.winMethod === 'ron') {
    assertSeats(count, input.discarderSeat, 'discarder');
    if (input.discarderSeat === input.winnerSeat) {
      throw new RangeError('the winner cannot discard the winning tile');
    }
  }
}

function assertSeats(playerCount: number, seat: number, name: string): void {
  if (!Number.isInteger(seat) || seat < 0 || seat >= playerCount) {
    throw new RangeError(`${name} seat out of range: ${String(seat)}`);
  }
}

function assertStoredHanFuInput(input: StoredHanFuInput): void {
  assertPaymentSeats(input);
  if (!Number.isInteger(input.fu) || input.fu < 20) {
    throw new RangeError(`fu out of range: ${String(input.fu)}`);
  }
  if (!Number.isInteger(input.han) || input.han < 1) {
    throw new RangeError(`han out of range: ${String(input.han)}`);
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

function paymentDeltas(input: PaymentSeats, basicPoints: number): number[] {
  const winnerSeat = directionForSeat(
    input.rule,
    input.dealerSeat,
    input.winnerSeat,
  );
  const common = {
    basicPoints,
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
