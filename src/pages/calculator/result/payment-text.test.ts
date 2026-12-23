import { describe, expect, it } from 'vitest';

import { computeRonPayment, computeTsumoPayment } from '../../../core/payments';
import type {
  Direction,
  Payment,
  RuleKind,
  WinMethod,
} from '../../../core/types';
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
  honba: number,
  payment: Payment,
  rule: RuleKind,
  seatWind: Direction,
  winMethod: WinMethod,
  locale: 'ja' | 'zh' = 'zh',
): ReturnType<typeof paymentText> {
  return paymentText({
    honba,
    locale,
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
      2,
      ron(2000, 2, 'yonma', 'south', 3),
      'yonma',
      'south',
      'ron',
    );

    expect(text.amount).toBe('8,000');
    expect(text.honba).toBe('本场2 +600');
    expect(text.sticks).toBe('供托3 +3,000');
    expect(text.totalReceipt).toBe(11600);
    expect(text.shares).toEqual([
      { amount: 8600, count: 1, kind: 'discarder' },
    ]);
  });

  it('splits a child tsumo into 親-子 and counts every payer', () => {
    const text = textOf(
      2,
      tsumo(2000, 2, 'yonma', 'south'),
      'yonma',
      'south',
      'tsumo',
    );

    expect(text.amount).toBe('4,000-2,000');
    expect(text.honba).toBe('本场2 +600');
    expect(text.totalReceipt).toBe(8600);
    expect(text.shares).toEqual([
      { amount: 4200, count: 1, kind: 'dealer' },
      { amount: 2200, count: 2, kind: 'nonDealer' },
    ]);
  });

  it('announces a dealer tsumo as 每家 for all three payers', () => {
    const text = textOf(
      0,
      tsumo(2000, 0, 'yonma', 'east'),
      'yonma',
      'east',
      'tsumo',
    );

    expect(text.amount).toBe('每家 4,000');
    expect(text.totalReceipt).toBe(12000);
    expect(text.shares).toEqual([{ amount: 4000, count: 3, kind: 'each' }]);
  });

  it('keeps オール for a dealer tsumo in Japanese', () => {
    const text = textOf(
      0,
      tsumo(2000, 0, 'yonma', 'east'),
      'yonma',
      'east',
      'tsumo',
      'ja',
    );

    expect(text.amount).toBe('4,000オール');
  });

  it('groups thousands in honba and stick bonuses', () => {
    const text = textOf(
      4,
      ron(2000, 4, 'yonma', 'south', 3),
      'yonma',
      'south',
      'ron',
    );

    expect(text.amount).toBe('8,000');
    expect(text.honba).toBe('本场4 +1,200');
    expect(text.sticks).toBe('供托3 +3,000');
  });

  it('pays a sanma child tsumo from the dealer and one child only', () => {
    const text = textOf(
      2,
      tsumo(2000, 2, 'sanma', 'south'),
      'sanma',
      'south',
      'tsumo',
    );

    expect(text.amount).toBe('4,000-2,000');
    expect(text.honba).toBe('本场2 +400');
    expect(text.totalReceipt).toBe(6400);
    expect(text.shares).toEqual([
      { amount: 4200, count: 1, kind: 'dealer' },
      { amount: 2200, count: 1, kind: 'nonDealer' },
    ]);
  });

  it('does not count the winner as a payer of a sanma dealer tsumo', () => {
    const text = textOf(
      0,
      tsumo(2000, 0, 'sanma', 'east'),
      'sanma',
      'east',
      'tsumo',
    );

    expect(text.amount).toBe('每家 4,000');
    expect(text.totalReceipt).toBe(8000);
    expect(text.shares).toEqual([{ amount: 4000, count: 2, kind: 'each' }]);
  });
});
