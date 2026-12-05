import { describe, expect, it } from 'vitest';

import {
  applyPayment,
  computeRonPayment,
  computeTsumoPayment,
  honbaBonus,
} from './payments';
import { basicPointsFor, seatsFor } from './rules';
import type { ScoreInterpretation } from './types';

/** One riichi stick, already deducted before the hand is scored. */
const STICK = 1000;

/**
 * Han/fu pairs covering every limit tier plus the fu boundaries a cap depends
 * on; `basicPointsFor` turns them into the base points payments use.
 */
const HAN_FU: readonly (readonly [number, number])[] = [
  [1, 30],
  [1, 40],
  [2, 25],
  [2, 30],
  [2, 40],
  [2, 70],
  [3, 25],
  [3, 30],
  [3, 40],
  [3, 60],
  [4, 20],
  [4, 25],
  [4, 30],
  [4, 40],
  [5, 30],
  [6, 30],
  [8, 30],
  [11, 30],
  [13, 30],
];

/** Only `payment` matters to `applyPayment`, so the rest of the hand is a stub. */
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

function ronPayment(
  basicPoints: number,
  winnerSeat: 'east' | 'south',
  options: {
    honba?: number;
    riichiSticks?: number;
    rule?: 'sanma' | 'yonma';
  } = {},
) {
  return computeRonPayment({
    basicPoints,
    from: 'west',
    honba: options.honba ?? 0,
    riichiSticks: options.riichiSticks ?? 0,
    rule: options.rule ?? 'yonma',
    winnerSeat,
  });
}

function tsumoPayment(
  basicPoints: number,
  winnerSeat: 'east' | 'south',
  options: {
    honba?: number;
    riichiSticks?: number;
    rule?: 'sanma' | 'yonma';
  } = {},
) {
  return computeTsumoPayment({
    basicPoints,
    honba: options.honba ?? 0,
    riichiSticks: options.riichiSticks ?? 0,
    rule: options.rule ?? 'yonma',
    winnerSeat,
  });
}

describe('ron', () => {
  it('rounds the individual payment up to 100', () => {
    expect(ronPayment(240, 'south').ron).toEqual({
      amount: 1000,
      from: 'west',
    });
    expect(ronPayment(1920, 'south').ron).toEqual({
      amount: 7700,
      from: 'west',
    });
    expect(ronPayment(1920, 'east').ron).toEqual({
      amount: 11600,
      from: 'west',
    });
    expect(ronPayment(320, 'south').ron?.amount).toBe(1300);
  });

  it('charges honba to the discarder', () => {
    expect(ronPayment(480, 'south', { honba: 2 }).ron?.amount).toBe(2600);
    expect(
      ronPayment(480, 'south', { honba: 2, rule: 'sanma' }).ron?.amount,
    ).toBe(2400);
  });

  it('adds the riichi stick pot on top of the players payments', () => {
    const payment = ronPayment(480, 'south', { riichiSticks: 2 });
    expect(payment.fromPlayers).toBe(2000);
    expect(payment.riichiStickBonus).toBe(2000);
    expect(payment.totalReceipt).toBe(4000);
  });
});

describe('tsumo', () => {
  it('splits the payment between dealer and children', () => {
    expect(tsumoPayment(1280, 'south').tsumo).toEqual({
      fromDealer: 2600,
      fromEachNonDealer: 1300,
    });
    expect(tsumoPayment(1280, 'south').fromPlayers).toBe(5200);
  });

  it('charges every other player the dealer amount when the dealer wins', () => {
    expect(tsumoPayment(2000, 'east').tsumo).toEqual({
      fromDealer: 0,
      fromEachNonDealer: 4000,
    });
    expect(tsumoPayment(2000, 'east').fromPlayers).toBe(12000);
  });

  it('has one dealer and one child payer in sanma', () => {
    expect(tsumoPayment(2000, 'south', { rule: 'sanma' }).fromPlayers).toBe(
      6000,
    );
    expect(tsumoPayment(2000, 'east', { rule: 'sanma' }).fromPlayers).toBe(
      8000,
    );
    expect(tsumoPayment(8000, 'south', { rule: 'sanma' }).tsumo).toEqual({
      fromDealer: 16000,
      fromEachNonDealer: 8000,
    });
  });

  it('adds honba to every payer', () => {
    expect(tsumoPayment(1280, 'south', { honba: 2 }).tsumo).toEqual({
      fromDealer: 2800,
      fromEachNonDealer: 1500,
    });
  });

  it('adds honba to both sanma payers', () => {
    expect(
      tsumoPayment(2000, 'south', { honba: 1, rule: 'sanma' }).tsumo,
    ).toEqual({ fromDealer: 4100, fromEachNonDealer: 2100 });
  });
});

describe('honbaBonus', () => {
  it('charges the whole ron surcharge to the discarder', () => {
    expect(honbaBonus('yonma', 'ron', 2)).toBe(600);
    expect(honbaBonus('sanma', 'ron', 2)).toBe(400);
  });

  it('charges 100 per honba to each tsumo payer', () => {
    expect(honbaBonus('yonma', 'tsumo', 2)).toBe(200);
    expect(honbaBonus('sanma', 'tsumo', 1)).toBe(100);
    expect(honbaBonus('yonma', 'tsumo', 0)).toBe(0);
  });
});

describe('applyPayment', () => {
  it('moves a ron payment from the discarder to the winner', () => {
    const deltas = applyPayment(
      paymentOnly(ronPayment(480, 'south')),
      'south',
      'yonma',
    );
    expect(deltas).toEqual({ east: 0, north: 0, south: 2000, west: -2000 });
  });

  it('moves a tsumo payment from every payer', () => {
    const deltas = applyPayment(
      paymentOnly(tsumoPayment(1280, 'south')),
      'south',
      'yonma',
    );
    expect(deltas).toEqual({
      east: -2600,
      north: -1300,
      south: 5200,
      west: -1300,
    });
  });

  it('credits the riichi stick pot to the winner', () => {
    const deltas = applyPayment(
      paymentOnly(ronPayment(480, 'south', { honba: 1, riichiSticks: 1 })),
      'south',
      'yonma',
    );
    expect(deltas.west).toBe(-2300);
    expect(deltas.south).toBe(3300);
  });

  it('leaves the missing sanma seat untouched', () => {
    const deltas = applyPayment(
      paymentOnly(tsumoPayment(2000, 'south', { rule: 'sanma' })),
      'south',
      'sanma',
    );
    expect(deltas).toEqual({ east: -4000, north: 0, south: 6000, west: -2000 });
  });

  it('moves a sanma ron payment from the discarder', () => {
    const deltas = applyPayment(
      paymentOnly(ronPayment(2000, 'east', { rule: 'sanma' })),
      'east',
      'sanma',
    );
    expect(deltas).toEqual({ east: 12000, north: 0, south: 0, west: -12000 });
  });
});

describe('payment invariants', () => {
  it('keeps every payment zero-sum apart from the stick pot', () => {
    let checked = 0;
    for (const [han, fu] of HAN_FU) {
      const basicPoints = basicPointsFor(han, fu, 0);
      for (const rule of ['sanma', 'yonma'] as const) {
        for (const winnerSeat of seatsFor(rule)) {
          const discarder = seatsFor(rule).find(seat => seat !== winnerSeat);
          if (discarder === undefined) throw new Error('no other seat');
          for (const honba of [0, 1, 2]) {
            for (const riichiSticks of [0, 1]) {
              const payments = [
                computeRonPayment({
                  basicPoints,
                  from: discarder,
                  honba,
                  riichiSticks,
                  rule,
                  winnerSeat,
                }),
                computeTsumoPayment({
                  basicPoints,
                  honba,
                  riichiSticks,
                  rule,
                  winnerSeat,
                }),
              ];
              for (const payment of payments) {
                const deltas = applyPayment(
                  paymentOnly(payment),
                  winnerSeat,
                  rule,
                );
                const pot = riichiSticks * STICK;
                // The winner takes the pot, so every other delta gives it up.
                expect(deltas[winnerSeat]).toBe(payment.fromPlayers + pot);
                expect(
                  Object.values(deltas).reduce((sum, delta) => sum + delta, 0),
                ).toBe(pot);
                checked++;
              }
            }
          }
        }
      }
    }
    expect(checked).toBeGreaterThan(1000);
  });
});
