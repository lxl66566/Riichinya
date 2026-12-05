import { describe, expect, it } from 'vitest';

import { computeRonPayment, computeTsumoPayment } from '../../../core/payments';
import type { Direction, RuleKind, WinMethod } from '../../../core/types';
import { paymentText } from './payment-text';

function ron(
  basicPoints: number,
  honba: number,
  rule: RuleKind,
  seatWind: Direction,
  riichiSticks = 0,
): ReturnType<typeof computeRonPayment> {
  return computeRonPayment({
    basicPoints,
    from: 'west',
    honba,
    riichiSticks,
    rule,
    winnerSeat: seatWind,
  });
}

function textOf(
  basicPoints: number,
  honba: number,
  payment: ReturnType<typeof computeRonPayment>,
  rule: RuleKind,
  seatWind: Direction,
  winMethod: WinMethod,
): ReturnType<typeof paymentText> {
  return paymentText({
    basicPoints,
    honba,
    payment,
    riichiSticks: 3,
    rule,
    seatWind,
    winMethod,
  });
}

function tsumo(
  basicPoints: number,
  honba: number,
  rule: RuleKind,
  seatWind: Direction,
): ReturnType<typeof computeTsumoPayment> {
  return computeTsumoPayment({
    basicPoints,
    honba,
    riichiSticks: 0,
    rule,
    winnerSeat: seatWind,
  });
}

describe('paymentText', () => {
  it('announces a child ron and folds honba and the stick pot into the receipt', () => {
    const text = textOf(
      2000,
      2,
      ron(2000, 2, 'yonma', 'south', 3),
      'yonma',
      'south',
      'ron',
    );

    expect(text.amount).toBe('8000');
    expect(text.honba).toBe('本場2 +600');
    expect(text.sticks).toBe('供托3 +3000');
    expect(text.totalReceipt).toBe(11600);
    expect(text.shares).toEqual([
      { amount: 8600, count: 1, kind: 'discarder' },
    ]);
  });

  it('splits a child tsumo into 親-子 and counts every payer', () => {
    const text = textOf(
      2000,
      2,
      tsumo(2000, 2, 'yonma', 'south'),
      'yonma',
      'south',
      'tsumo',
    );

    expect(text.amount).toBe('4000-2000');
    expect(text.honba).toBe('本場2 +600');
    expect(text.totalReceipt).toBe(8600);
    expect(text.shares).toEqual([
      { amount: 4200, count: 1, kind: 'dealer' },
      { amount: 2200, count: 2, kind: 'nonDealer' },
    ]);
  });

  it('announces a dealer tsumo as オール for all three payers', () => {
    const text = textOf(
      2000,
      0,
      tsumo(2000, 0, 'yonma', 'east'),
      'yonma',
      'east',
      'tsumo',
    );

    expect(text.amount).toBe('4000オール');
    expect(text.totalReceipt).toBe(12000);
    expect(text.shares).toEqual([{ amount: 4000, count: 3, kind: 'each' }]);
  });

  it('pays a sanma child tsumo from the dealer and one child only', () => {
    const text = textOf(
      2000,
      2,
      tsumo(2000, 2, 'sanma', 'south'),
      'sanma',
      'south',
      'tsumo',
    );

    expect(text.amount).toBe('4000-2000');
    expect(text.honba).toBe('本場2 +400');
    expect(text.totalReceipt).toBe(6400);
    expect(text.shares).toEqual([
      { amount: 4200, count: 1, kind: 'dealer' },
      { amount: 2200, count: 1, kind: 'nonDealer' },
    ]);
  });

  it('does not count the winner as a payer of a sanma dealer tsumo', () => {
    const text = textOf(
      2000,
      0,
      tsumo(2000, 0, 'sanma', 'east'),
      'sanma',
      'east',
      'tsumo',
    );

    expect(text.amount).toBe('4000オール');
    expect(text.totalReceipt).toBe(8000);
    expect(text.shares).toEqual([{ amount: 4000, count: 2, kind: 'each' }]);
  });
});
