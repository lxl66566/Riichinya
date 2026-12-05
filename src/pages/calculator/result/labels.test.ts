import { describe, expect, it } from 'vitest';

import type { ScoreInterpretation } from '../../../core/types';
import {
  doraChips,
  fixedFuNotes,
  fuEntryText,
  WAIT_LABELS,
  yakuBadge,
} from './labels';
import { limitLabel, limitToneClass } from './limit';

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
  it('shows han for an ordinary yaku', () => {
    const badge = yakuBadge({ han: 1, name: 'tanyao' });

    expect(badge).toEqual({
      han: '1翻',
      ja: '断幺九',
      multiplier: 0,
      zh: '断幺九',
    });
  });

  it('replaces the han badge with the yakuman tier', () => {
    const badge = yakuBadge({
      han: 26,
      limit: 'double-yakuman',
      name: 'daisuushii',
    });

    expect(badge.han).toBe('二倍役满');
    expect(badge.ja).toBe('大四喜');
    expect(badge.multiplier).toBe(2);
  });
});

describe('limit badge', () => {
  it('labels every limit id, including stacked yakuman', () => {
    expect(limitLabel('mangan')).toBe('满贯');
    expect(limitLabel('double-yakuman')).toBe('二倍役满');
    expect(limitLabel('triple-yakuman')).toBe('三倍役满');
    expect(limitLabel('quadruple-yakuman')).toBe('四倍役满');
    expect(limitLabel(undefined)).toBeUndefined();
  });

  it('uses the reference page ramp for each tier', () => {
    expect(limitToneClass(2000)).toBe('bg-blue-100 text-blue-900');
    expect(limitToneClass(3000)).toBe('bg-green-100 text-green-900');
    expect(limitToneClass(4000)).toBe('bg-orange-100 text-orange-900');
    expect(limitToneClass(6000)).toBe('bg-red-100 text-red-900');
    expect(limitToneClass(8000)).toBe('bg-purple-100 text-purple-900');
  });
});

describe('wait labels', () => {
  it('covers every wait type the engine reports', () => {
    expect(WAIT_LABELS).toEqual({
      kanchan: '嵌張',
      'kokushi-single': '国士',
      'kokushi-wide': '国士',
      penchan: '辺張',
      ryanmen: '両面',
      shanpon: '双碰',
      tanki: '単騎',
    });
  });
});

describe('doraChips', () => {
  it('keeps all four chips in a fixed order', () => {
    expect(doraChips({ aka: 1, dora: 2, kita: 3, total: 10, ura: 4 })).toEqual([
      { count: 2, key: 'dora', label: '表' },
      { count: 4, key: 'ura', label: '裏' },
      { count: 1, key: 'aka', label: '赤' },
      { count: 3, key: 'kita', label: '抜き北' },
    ]);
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
    );
    const pinfuTsumo = fixedFuNotes(
      interpretationOf({
        fu: 20,
        rawFu: 20,
        yaku: [{ han: 1, name: 'pinfu' }],
      }),
      'tsumo',
    );

    expect(chiitoi).toEqual(['七対子固定 25 符，不进位']);
    expect(pinfuTsumo).toEqual(['平和自摸固定 20 符']);
  });

  it('explains an open all-run hand rounded to 30 fu', () => {
    const notes = fixedFuNotes(
      interpretationOf({ fu: 30, rawFu: 20, yaku: [] }),
      'ron',
    );

    expect(notes).toEqual(['食い平和形固定 30 符']);
  });
});
