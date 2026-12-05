import { describe, expect, it } from 'vitest';

import {
  hanFuDeltas,
  handLabel,
  manualDeltas,
  toPlayerDeltas,
} from './hand-quick';

const YONMA = 4;
const SANMA = 3;

describe('han/fu payments', () => {
  it('pays a child ron, adds honba and hands the stick pot to the winner', () => {
    const deltas = hanFuDeltas({
      dealerSeat: 0,
      discarderSeat: 2,
      fu: 30,
      han: 3,
      honba: 1,
      playerCount: YONMA,
      riichiSticks: 1,
      winMethod: 'ron',
      winnerSeat: 1,
    });

    // 30 * 2^5 = 960, child ron 4x = 3,900 after rounding, +300 honba.
    expect(deltas).toEqual([0, 5200, -4200, 0]);
    expect(deltas.reduce((sum, delta) => sum + delta, 0)).toBe(1000);
  });

  it('pays a dealer ron at 6x and rounds the payment up to 100', () => {
    const deltas = hanFuDeltas({
      dealerSeat: 1,
      discarderSeat: 3,
      fu: 40,
      han: 4,
      honba: 2,
      playerCount: YONMA,
      riichiSticks: 0,
      winMethod: 'ron',
      winnerSeat: 1,
    });

    // 40 * 2^6 is capped at 2,000; dealer ron 6x = 12,000, +600 honba.
    expect(deltas).toEqual([0, 12600, 0, -12600]);
  });

  it('splits a child tsumo between the dealer and the other players', () => {
    const deltas = hanFuDeltas({
      dealerSeat: 0,
      fu: 40,
      han: 4,
      honba: 0,
      playerCount: YONMA,
      riichiSticks: 0,
      winMethod: 'tsumo',
      winnerSeat: 2,
    });

    expect(deltas).toEqual([-4000, -2000, 8000, -2000]);
  });

  it('charges every payer double when the dealer wins', () => {
    const deltas = hanFuDeltas({
      dealerSeat: 0,
      fu: 40,
      han: 4,
      honba: 0,
      playerCount: YONMA,
      riichiSticks: 0,
      winMethod: 'tsumo',
      winnerSeat: 0,
    });

    expect(deltas).toEqual([12000, -4000, -4000, -4000]);
  });

  it('adds 100 per payer for honba on a tsumo', () => {
    const deltas = hanFuDeltas({
      dealerSeat: 0,
      fu: 40,
      han: 4,
      honba: 2,
      playerCount: YONMA,
      riichiSticks: 0,
      winMethod: 'tsumo',
      winnerSeat: 2,
    });

    expect(deltas).toEqual([-4200, -2200, 8600, -2200]);
  });

  it('supports sanma with two payers', () => {
    const tsumo = hanFuDeltas({
      dealerSeat: 0,
      fu: 30,
      han: 3,
      honba: 0,
      playerCount: SANMA,
      riichiSticks: 0,
      winMethod: 'tsumo',
      winnerSeat: 2,
    });
    const ron = hanFuDeltas({
      dealerSeat: 0,
      discarderSeat: 2,
      fu: 40,
      han: 4,
      honba: 1,
      playerCount: SANMA,
      riichiSticks: 0,
      winMethod: 'ron',
      winnerSeat: 1,
    });

    expect(tsumo).toEqual([-2000, -1000, 3000]);
    expect(ron).toEqual([0, 8300, -8300]);
  });

  it('rounds each payment up to 100 at the lowest values', () => {
    // 20 * 2^3 = 160 base.
    const ron = hanFuDeltas({
      dealerSeat: 0,
      discarderSeat: 3,
      fu: 20,
      han: 1,
      honba: 0,
      playerCount: YONMA,
      riichiSticks: 0,
      winMethod: 'ron',
      winnerSeat: 1,
    });
    const tsumo = hanFuDeltas({
      dealerSeat: 0,
      fu: 20,
      han: 1,
      honba: 0,
      playerCount: YONMA,
      riichiSticks: 0,
      winMethod: 'tsumo',
      winnerSeat: 1,
    });

    expect(ron).toEqual([0, 700, 0, -700]);
    expect(tsumo).toEqual([-400, 800, -200, -200]);
  });

  it('rejects a discarder that is the winner', () => {
    expect(() =>
      hanFuDeltas({
        dealerSeat: 0,
        discarderSeat: 2,
        fu: 30,
        han: 3,
        honba: 0,
        playerCount: YONMA,
        riichiSticks: 0,
        winMethod: 'ron',
        winnerSeat: 2,
      }),
    ).toThrow(RangeError);
  });
});

describe('direct payments', () => {
  it('collects the payer amounts and the stick pot', () => {
    const deltas = manualDeltas({
      payments: [0, 0, 3000, 2000],
      playerCount: YONMA,
      riichiSticks: 1,
      winnerSeat: 0,
    });

    expect(deltas).toEqual([6000, 0, -3000, -2000]);
  });

  it('rejects a winner payment and empty payments', () => {
    expect(() =>
      manualDeltas({
        payments: [1000, 0, 0, 0],
        playerCount: YONMA,
        riichiSticks: 0,
        winnerSeat: 0,
      }),
    ).toThrow(RangeError);
    expect(() =>
      manualDeltas({
        payments: [0, 0, 0, 0],
        playerCount: YONMA,
        riichiSticks: 0,
        winnerSeat: 0,
      }),
    ).toThrow(RangeError);
  });
});

describe('hand labels', () => {
  it('builds a child ron label with the round and fu/han', () => {
    expect(
      handLabel({
        dealerSeat: 0,
        fu: 30,
        han: 3,
        honba: 0,
        round: '東1局',
        winMethod: 'ron',
        winnerSeat: 1,
      }),
    ).toBe('東1局 ロン 30符3翻');
  });

  it('builds a dealer tsumo label with honba', () => {
    expect(
      handLabel({
        dealerSeat: 2,
        fu: 40,
        han: 4,
        honba: 2,
        winMethod: 'tsumo',
        winnerSeat: 2,
      }),
    ).toBe('親ツモ 40符4翻 2本場');
  });

  it('omits fu/han for direct payment entries', () => {
    expect(
      handLabel({
        dealerSeat: 0,
        honba: 0,
        round: '南2局',
        winMethod: 'ron',
        winnerSeat: 1,
      }),
    ).toBe('南2局 ロン');
  });
});

describe('seat deltas to player ids', () => {
  it('maps every seat and keeps zero deltas', () => {
    expect(toPlayerDeltas(['a', 'b', 'c'], [3900, -3900, 0])).toEqual({
      a: 3900,
      b: -3900,
      c: 0,
    });
  });

  it('rejects a length mismatch', () => {
    expect(() => toPlayerDeltas(['a'], [0, 0])).toThrow(RangeError);
  });
});
