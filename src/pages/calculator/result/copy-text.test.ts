import { describe, expect, it } from 'vitest';

import { computeRonPayment } from '../../../core/payments';
import { SOUL_RULES } from '../../../core/rules';
import type { HandInput, ScoreInterpretation } from '../../../core/types';
import { copyText } from './copy-text';

function handOf(overrides: Partial<HandInput> = {}): HandInput {
  return {
    chankan: false,
    chiihou: false,
    closedTiles: [],
    doraIndicators: [],
    doubleRiichi: false,
    from: 'west',
    haitei: false,
    honba: 0,
    houtei: false,
    ippatsu: false,
    kita: 0,
    melds: [],
    riichi: false,
    riichiSticks: 0,
    rinshan: false,
    roundWind: 'east',
    rule: 'yonma',
    rules: SOUL_RULES,
    seatWind: 'south',
    tenhou: false,
    uraIndicators: [],
    winMethod: 'ron',
    winningTile: '4m',
    ...overrides,
  };
}

function interpretationOf(
  overrides: Partial<ScoreInterpretation> = {},
): ScoreInterpretation {
  return {
    basicPoints: 2000,
    dora: { aka: 1, dora: 1, kita: 0, total: 2, ura: 0 },
    fu: 30,
    fuEntries: [
      { reason: 'base', value: 20 },
      { reason: 'closed ron', value: 10 },
    ],
    han: 4,
    isStandardHand: true,
    limit: 'mangan',
    payment: computeRonPayment({
      basicPoints: 2000,
      from: 'west',
      honba: 0,
      riichiSticks: 0,
      rule: 'yonma',
      winnerSeat: 'south',
    }),
    rawFu: 30,
    waitType: 'ryanmen',
    yaku: [
      { han: 1, name: 'tanyao' },
      { han: 1, name: 'pinfu' },
    ],
    yakuHan: 2,
    ...overrides,
  };
}

describe('copyText', () => {
  it('writes the announcement, yaku, fu rows and dora as plain text', () => {
    const text = copyText({
      hand: handOf(),
      interpretation: interpretationOf(),
      locale: 'zh',
    });

    expect(text).toBe(
      [
        '满贯',
        '荣和 8,000点',
        '受取 8000点',
        '役: 断幺九 1翻 / 平和 1翻',
        '30符 4翻',
        '符: 30符 (原始 30符)',
        '  副底 +20',
        '  门前荣和 +10',
        '宝牌: 表1 里0 赤1 拔北0',
      ].join('\n'),
    );
  });

  it('includes honba and the stick pot when they change the payment', () => {
    const hand = handOf({ honba: 2, riichiSticks: 1 });
    const text = copyText({
      hand,
      interpretation: interpretationOf({
        payment: computeRonPayment({
          basicPoints: 2000,
          from: 'west',
          honba: 2,
          riichiSticks: 1,
          rule: 'yonma',
          winnerSeat: 'south',
        }),
      }),
      locale: 'zh',
    });

    expect(text).toContain('本场2 +600 供托1 +1,000');
    expect(text).toContain('受取 9600点');
  });
});
