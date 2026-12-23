import { describe, expect, it } from 'vitest';

import type { ScoreInterpretation } from '../../../core/types';
import {
  doraChips,
  fixedFuNotes,
  fuEntryText,
  isYakumanInterpretation,
  yakuBadge,
} from './labels';
import { limitLabel, limitTone, limitToneClass } from './limit';

function interpretationOf(
  overrides: Partial<ScoreInterpretation>,
): ScoreInterpretation {
  return {
    basicPoints: 0,
    dora: { aka: 0, dora: 0, kita: 0, total: 0, ura: 0 },
    fu: 30,
    fuEntries: [],
    han: 1,
    isStandardHand: true,
    payment: {
      fromPlayers: 0,
      kind: 'ron',
      riichiStickBonus: 0,
      totalReceipt: 0,
    },
    rawFu: 30,
    waitType: 'ryanmen',
    yaku: [],
    yakuHan: 1,
    ...overrides,
  };
}

describe('yakuBadge', () => {
  it('shows han for an ordinary yaku in the han unit of the locale', () => {
    expect(yakuBadge({ han: 1, name: 'tanyao' }, 'zh')).toEqual({
      han: '1翻',
      multiplier: 0,
      name: '断幺九',
    });
    expect(yakuBadge({ han: 2, name: 'tanyao' }, 'ja').han).toBe('2飜');
    expect(yakuBadge({ han: 1, name: 'tanyao' }, 'ja').name).toBe('断幺九');
  });

  it('replaces the han badge with the yakuman tier in the UI language', () => {
    const hit = {
      han: 26,
      limit: 'double-yakuman',
      name: 'daisuushii',
    } as const;

    expect(yakuBadge(hit, 'zh')).toEqual({
      han: '二倍役满',
      multiplier: 2,
      name: '大四喜',
    });
    expect(yakuBadge(hit, 'ja')).toEqual({
      han: 'ダブル役満',
      multiplier: 2,
      name: '大四喜',
    });
  });
});

describe('limit badge', () => {
  it('labels every limit id, including stacked yakuman', () => {
    expect(limitLabel('mangan', 'zh')).toBe('满贯');
    expect(limitLabel('mangan', 'ja')).toBe('満貫');
    expect(limitLabel('double-yakuman', 'zh')).toBe('二倍役满');
    expect(limitLabel('triple-yakuman', 'ja')).toBe('三倍役満');
    expect(limitLabel('quadruple-yakuman', 'zh')).toBe('四倍役满');
    expect(limitLabel(undefined, 'zh')).toBeUndefined();
  });

  it('maps each tier threshold to one ramp token', () => {
    expect(limitTone(0)).toBe('plain');
    expect(limitTone(1999)).toBe('plain');
    expect(limitTone(2000)).toBe('mangan');
    expect(limitTone(3000)).toBe('haneman');
    expect(limitTone(4000)).toBe('baiman');
    expect(limitTone(6000)).toBe('sanbaiman');
    expect(limitTone(8000)).toBe('yakuman');
    expect(limitTone(16000)).toBe('double-yakuman');
  });

  it('uses the reference page ramp for each tier', () => {
    expect(limitToneClass(1000)).toBe('ui-limit--plain');
    expect(limitToneClass(2000)).toBe('ui-limit--mangan');
    expect(limitToneClass(3000)).toBe('ui-limit--haneman');
    expect(limitToneClass(4000)).toBe('ui-limit--baiman');
    expect(limitToneClass(6000)).toBe('ui-limit--sanbaiman');
    expect(limitToneClass(8000)).toBe('ui-limit--yakuman');
    expect(limitToneClass(16000)).toBe('ui-limit--double-yakuman');
  });
});

describe('doraChips', () => {
  it('keeps sanma chips in a fixed order', () => {
    const dora = { aka: 1, dora: 2, kita: 3, total: 10, ura: 4 };

    expect(doraChips(dora, 'zh', 'sanma')).toEqual([
      { count: 2, key: 'dora', label: '表' },
      { count: 4, key: 'ura', label: '里' },
      { count: 1, key: 'aka', label: '赤' },
      { count: 3, key: 'kita', label: '拔北' },
    ]);
    expect(doraChips(dora, 'ja', 'sanma').map(chip => chip.label)).toEqual([
      '表',
      '裏',
      '赤',
      '抜き北',
    ]);
  });

  it('omits the 抜き北 chip in yonma', () => {
    const dora = { aka: 1, dora: 2, kita: 0, total: 3, ura: 4 };

    expect(doraChips(dora, 'zh', 'yonma')).toEqual([
      { count: 2, key: 'dora', label: '表' },
      { count: 4, key: 'ura', label: '里' },
      { count: 1, key: 'aka', label: '赤' },
    ]);
    expect(doraChips(dora, 'ja', 'yonma').map(chip => chip.key)).toEqual([
      'dora',
      'ura',
      'aka',
    ]);
  });
});

describe('isYakumanInterpretation', () => {
  it('is true only when a yaku hit carries a yakuman limit', () => {
    expect(
      isYakumanInterpretation(
        interpretationOf({ yaku: [{ han: 1, name: 'tanyao' }] }),
      ),
    ).toBe(false);
    expect(
      isYakumanInterpretation(
        interpretationOf({
          yaku: [{ han: 13, limit: 'yakuman', name: 'daisangen' }],
        }),
      ),
    ).toBe(true);
  });
});

describe('fu display', () => {
  it('marks the 七対子 row as a fixed total', () => {
    const rows = fuEntryText(
      interpretationOf({
        fu: 25,
        fuEntries: [{ reason: 'chiitoitsu', value: 25 }],
        rawFu: 25,
      }),
      'zh',
    );

    expect(rows).toEqual([{ label: '七对子', value: '25' }]);
  });

  it('explains both fixed-total cases', () => {
    const chiitoi = fixedFuNotes(
      interpretationOf({
        fu: 25,
        rawFu: 25,
        yaku: [{ han: 2, name: 'chiitoitsu' }],
      }),
      'ron',
      'zh',
    );
    const pinfuTsumo = fixedFuNotes(
      interpretationOf({
        fu: 20,
        rawFu: 20,
        yaku: [{ han: 1, name: 'pinfu' }],
      }),
      'tsumo',
      'ja',
    );

    expect(chiitoi).toEqual(['七对子固定 25 符，不进位']);
    expect(pinfuTsumo).toEqual(['平和ツモは 20 符固定']);
  });

  it('explains an open all-run hand rounded to 30 fu', () => {
    const notes = fixedFuNotes(
      interpretationOf({ fu: 30, rawFu: 20, yaku: [] }),
      'ron',
      'zh',
    );

    expect(notes).toEqual(['副露平和形固定 30 符']);
  });
});
