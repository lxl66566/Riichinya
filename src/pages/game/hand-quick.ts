/**
 * Quick-hand arithmetic for the scorekeeper: converts han/fu or direct payments
 * into per-seat point deltas, and builds the audit label stored with the entry.
 * Seats follow `Session.players` order.
 */
import type { WinMethod } from '../../core/types';

/** Base points are capped at mangan, per the standard `fu * 2^(han + 2)` table. */
const BASE_POINTS_CAP = 2000;
const HONBA_RON = 300;
const HONBA_TSUMO = 100;
const RIICHI_STICK_POINTS = 1000;
/** Every payment is rounded up to this unit after applying the multiplier. */
const PAYMENT_UNIT = 100;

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
  playerCount: number;
  riichiSticks: number;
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

/** Audit label, e.g. `東1局 ロン 30符3翻` or `親ツモ 40符4翻 2本場`. */
export function handLabel(input: HandLabelInput): string {
  const round = input.round?.trim() ?? '';
  const win =
    input.winMethod === 'ron'
      ? 'ロン'
      : input.winnerSeat === input.dealerSeat
        ? '親ツモ'
        : '子ツモ';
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
  const deltas = Array.from({ length: input.playerCount }, () => 0);
  const base = Math.min(input.fu * 2 ** (input.han + 2), BASE_POINTS_CAP);
  const winnerIsDealer = input.winnerSeat === input.dealerSeat;

  if (input.winMethod === 'ron') {
    const multiplier = winnerIsDealer ? 6 : 4;
    const payment = roundUpToUnit(base * multiplier) + input.honba * HONBA_RON;
    deltas[input.winnerSeat] =
      payment + input.riichiSticks * RIICHI_STICK_POINTS;
    deltas[input.discarderSeat] = -payment;
  } else {
    let received = 0;
    for (let seat = 0; seat < input.playerCount; seat += 1) {
      if (seat === input.winnerSeat) {
        continue;
      }
      // The dealer pays double; a dealer win doubles every non-dealer payment.
      const multiplier = winnerIsDealer || seat === input.dealerSeat ? 2 : 1;
      const payment =
        roundUpToUnit(base * multiplier) + input.honba * HONBA_TSUMO;
      deltas[seat] = -payment;
      received += payment;
    }
    deltas[input.winnerSeat] =
      received + input.riichiSticks * RIICHI_STICK_POINTS;
  }

  return deltas;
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
  deltas[input.winnerSeat] =
    received + input.riichiSticks * RIICHI_STICK_POINTS;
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
  assertSeats(input.playerCount, input.winnerSeat, 'winner');
  assertSeats(input.playerCount, input.dealerSeat, 'dealer');
  if (!Number.isInteger(input.fu) || input.fu < 20 || input.fu > 110) {
    throw new RangeError(`fu out of range: ${String(input.fu)}`);
  }
  if (!Number.isInteger(input.han) || input.han < 1 || input.han > 13) {
    throw new RangeError(`han out of range: ${String(input.han)}`);
  }
  assertCount(input.honba, 'honba');
  assertCount(input.riichiSticks, 'riichiSticks');
  if (input.winMethod === 'ron') {
    assertSeats(input.playerCount, input.discarderSeat, 'discarder');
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

function roundUpToUnit(value: number): number {
  return Math.ceil(value / PAYMENT_UNIT) * PAYMENT_UNIT;
}
