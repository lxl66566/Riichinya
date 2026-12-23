import { describe, expect, it } from 'vitest';

import { entryWriteFailures, RIICHI_STICK_VALUE } from '../../store/sessions';
import { handDetailLabel } from './entry-detail';
import {
  assertPotCovers,
  hanFuDeltas,
  handDetail,
  manualDeltas,
  MAX_QUICK_HAN,
  QuickHandError,
  type QuickHandIssue,
  storedHandDeltas,
  toPlayerDeltas,
} from './hand-quick';

describe('han/fu payments', () => {
  it('pays a child ron, adds honba and hands the stick pot to the winner', () => {
    const deltas = hanFuDeltas({
      dealerSeat: 0,
      discarderSeat: 2,
      fu: 30,
      han: 3,
      honba: 1,
      riichiSticks: 1,
      rule: 'yonma',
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
      riichiSticks: 0,
      rule: 'yonma',
      winMethod: 'ron',
      winnerSeat: 1,
    });

    // 40 * 2^6 is capped at 2,000; dealer ron 6x = 12,000, +600 honba.
    expect(deltas).toEqual([0, 12600, 0, -12600]);
  });

  it('pays haneman instead of capping every hand at mangan', () => {
    const deltas = hanFuDeltas({
      dealerSeat: 0,
      discarderSeat: 3,
      fu: 30,
      han: 6,
      honba: 0,
      riichiSticks: 0,
      rule: 'yonma',
      winMethod: 'ron',
      winnerSeat: 1,
    });

    expect(deltas).toEqual([0, 12000, 0, -12000]);
  });

  it('pays 13 and 26 han as a single yakuman', () => {
    const common = {
      dealerSeat: 0,
      discarderSeat: 3,
      fu: 30,
      honba: 0,
      riichiSticks: 0,
      rule: 'yonma' as const,
      winMethod: 'ron' as const,
      winnerSeat: 1,
    };
    const single = hanFuDeltas({ ...common, han: 13 });
    const kazoe = hanFuDeltas({ ...common, han: 26 });

    // 雀魂 counts 13+ han as one yakuman tier; stacked yakuman come from
    // stored calculator tiers, not from a han multiple.
    expect(single).toEqual([0, 32000, 0, -32000]);
    expect(kazoe).toEqual([0, 32000, 0, -32000]);
  });

  it('keeps the stored limit tier when a calculator record is edited', () => {
    const common = {
      dealerSeat: 0,
      discarderSeat: 3,
      fu: 30,
      honba: 0,
      riichiSticks: 0,
      rule: 'yonma' as const,
      winMethod: 'ron' as const,
      winnerSeat: 1,
    };
    // Kazoe yakuman stores 13 han per tier, so 26 han is still a single yakuman.
    expect(storedHandDeltas({ ...common, han: 26, limit: 'yakuman' })).toEqual([
      0, 32000, 0, -32000,
    ]);
    // Stacked yakuman and kan-heavy fu exceed the quick table bounds.
    expect(
      storedHandDeltas({ ...common, han: 39, limit: 'triple-yakuman' }),
    ).toEqual([0, 96000, 0, -96000]);
    expect(
      storedHandDeltas({ ...common, fu: 140, han: 3, limit: 'mangan' }),
    ).toEqual([0, 8000, 0, -8000]);
  });

  it('splits a child tsumo between the dealer and the other players', () => {
    const deltas = hanFuDeltas({
      dealerSeat: 0,
      fu: 40,
      han: 4,
      honba: 0,
      riichiSticks: 0,
      rule: 'yonma',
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
      riichiSticks: 0,
      rule: 'yonma',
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
      riichiSticks: 0,
      rule: 'yonma',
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
      riichiSticks: 0,
      rule: 'sanma',
      winMethod: 'tsumo',
      winnerSeat: 2,
    });
    const ron = hanFuDeltas({
      dealerSeat: 0,
      discarderSeat: 2,
      fu: 40,
      han: 4,
      honba: 1,
      riichiSticks: 0,
      rule: 'sanma',
      winMethod: 'ron',
      winnerSeat: 1,
    });

    expect(tsumo).toEqual([-2000, -1000, 3000]);
    // Sanma honba is 200 per counter, not the yonma 300.
    expect(ron).toEqual([0, 8200, -8200]);
  });

  it('rounds each payment up to 100 at the lowest values', () => {
    // 20 * 2^3 = 160 base.
    const ron = hanFuDeltas({
      dealerSeat: 0,
      discarderSeat: 3,
      fu: 20,
      han: 1,
      honba: 0,
      riichiSticks: 0,
      rule: 'yonma',
      winMethod: 'ron',
      winnerSeat: 1,
    });
    const tsumo = hanFuDeltas({
      dealerSeat: 0,
      fu: 20,
      han: 1,
      honba: 0,
      riichiSticks: 0,
      rule: 'yonma',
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
        riichiSticks: 0,
        rule: 'yonma',
        winMethod: 'ron',
        winnerSeat: 2,
      }),
    ).toThrow(RangeError);
  });

  it('rejects han above the quick-table range', () => {
    expect(() =>
      hanFuDeltas({
        dealerSeat: 0,
        discarderSeat: 2,
        fu: 30,
        han: MAX_QUICK_HAN + 1,
        honba: 0,
        riichiSticks: 0,
        rule: 'yonma',
        winMethod: 'ron',
        winnerSeat: 1,
      }),
    ).toThrow(RangeError);
  });
});

describe('direct payments', () => {
  it('collects the payer amounts and the stick pot', () => {
    const deltas = manualDeltas({
      payments: [0, 0, 3000, 2000],
      playerCount: 4,
      riichiSticks: 1,
      winnerSeat: 0,
    });

    expect(deltas).toEqual([6000, 0, -3000, -2000]);
  });

  it('rejects a winner payment and empty payments', () => {
    expect(() =>
      manualDeltas({
        payments: [1000, 0, 0, 0],
        playerCount: 4,
        riichiSticks: 0,
        winnerSeat: 0,
      }),
    ).toThrow(RangeError);
    expect(() =>
      manualDeltas({
        payments: [0, 0, 0, 0],
        playerCount: 4,
        riichiSticks: 0,
        winnerSeat: 0,
      }),
    ).toThrow(QuickHandError);
  });
});

describe('riichi pot', () => {
  it('hands the declared sticks to the winner, so the entry takes them back', () => {
    const deltas = hanFuDeltas({
      dealerSeat: 0,
      discarderSeat: 2,
      fu: 30,
      han: 3,
      honba: 0,
      riichiSticks: 2,
      rule: 'yonma',
      winMethod: 'ron',
      winnerSeat: 1,
    });

    expect(deltas).toEqual([0, 5900, -3900, 0]);
    // `potDelta = -sticks * 1000` makes the entry zero-sum.
    expect(deltas.reduce((sum, delta) => sum + delta, 0)).toBe(2000);
  });

  it('rejects a stick count the pot cannot pay with a typed issue', () => {
    expect(quickIssue(2, 1000)).toEqual({
      code: 'potShort',
      need: 2000,
      pot: 1000,
    });
    expect(quickIssue(1, 1000)).toBeUndefined();
    expect(quickIssue(0, 0)).toBeUndefined();
  });

  it('matches the store take-all-pot invariant for whole-stick pots', () => {
    for (const sticks of [0, 1, 2, 3]) {
      for (const pot of [0, 1000, 2000, 3000]) {
        const covered = quickIssue(sticks, pot) === undefined;
        const settled =
          entryWriteFailures(
            {
              deltas: {},
              id: 'preview',
              kind: 'hand',
              potDelta: -sticks * RIICHI_STICK_VALUE,
            },
            pot,
          ).length === 0;
        // The typed underflow check and the store leftover check together
        // accept exactly the hands that take the whole pot.
        expect(covered && settled).toBe(sticks * RIICHI_STICK_VALUE === pot);
      }
    }
  });
});

/** Issue reported by a rejected stick count, or undefined when it fits. */
function quickIssue(
  riichiSticks: number,
  pot: number,
): QuickHandIssue | undefined {
  try {
    assertPotCovers(riichiSticks, pot);
    return undefined;
  } catch (caught) {
    return caught instanceof QuickHandError ? caught.issue : undefined;
  }
}

describe('hand details', () => {
  it('rebuilds the zh label of a child ron quick hand', () => {
    const detail = handDetail({
      dealerSeat: 0,
      fu: 30,
      han: 3,
      honba: 0,
      round: '東1局',
      winMethod: 'ron',
      winnerSeat: 1,
    });

    expect(handDetailLabel(detail, 'zh')).toBe('東1局 荣和 30符 3翻');
    expect(handDetailLabel(detail, 'ja')).toBe('東1局 ロン 30符 3飜');
  });

  it('rebuilds a dealer tsumo label with honba', () => {
    const detail = handDetail({
      dealerSeat: 2,
      fu: 40,
      han: 4,
      honba: 2,
      winMethod: 'tsumo',
      winnerSeat: 2,
    });

    expect(handDetailLabel(detail, 'zh')).toBe('亲家自摸 40符 4翻 2本场');
    expect(handDetailLabel(detail, 'ja')).toBe('親ツモ 40符 4飜 2本場');
  });

  it('omits fu/han for direct payment entries', () => {
    const detail = handDetail({
      dealerSeat: 0,
      honba: 0,
      round: '南2局',
      winMethod: 'ron',
      winnerSeat: 1,
    });

    expect(handDetailLabel(detail, 'zh')).toBe('南2局 荣和');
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
