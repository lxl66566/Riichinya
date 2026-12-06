import { describe, expect, it } from 'vitest';

import { parseTiles } from './tiles';
import {
  YAKU_GROUPS,
  YAKU_GROUP_LABELS,
  YAKU_META,
  YAKU_ROWS,
  yakuMeta,
} from './yaku-catalog';

const keyedRows = YAKU_ROWS.filter(row => 'key' in row);
const yakumanRows = YAKU_ROWS.filter(row => row.group === 'yakuman');
const hanRows = YAKU_ROWS.filter(row => row.yakumanMultiplier === 0);

describe('YAKU_META', () => {
  it('names every engine yaku without duplicates', () => {
    const keys = Object.keys(YAKU_META);
    expect(new Set(keys).size).toBe(keys.length);
    for (const meta of Object.values(YAKU_META)) {
      expect(meta.ja).not.toBe('');
      expect(meta.zh).not.toBe('');
      expect(meta.en).not.toBe('');
      expect(meta.description).not.toBe('');
    }
  });
});

describe('YAKU_ROWS', () => {
  it('has exactly one keyed row per engine yaku', () => {
    const keys = keyedRows.map(row => row.key);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys.toSorted()).toEqual(Object.keys(YAKU_META).toSorted());
  });

  it('names every row', () => {
    for (const row of YAKU_ROWS) {
      const meta = yakuMeta(row);
      expect(meta.ja).not.toBe('');
      expect(row.stacking).not.toBe('');
    }
  });

  it('labels every group', () => {
    for (const group of YAKU_GROUPS) {
      expect(YAKU_GROUP_LABELS[group]).not.toBe('');
    }
  });

  it('keeps rows grouped in display order', () => {
    const order = YAKU_ROWS.map(row => YAKU_GROUPS.indexOf(row.group));
    expect(order).toEqual(order.toSorted((a, b) => a - b));
    expect(YAKU_ROWS.every(row => YAKU_GROUPS.includes(row.group))).toBe(true);
  });

  it('gives every yakuman row a matching multiplier and han count', () => {
    for (const row of yakumanRows) {
      expect(row.yakumanMultiplier).toBeGreaterThanOrEqual(1);
      expect(row.hanClosed).toBe(13 * row.yakumanMultiplier);
      expect(row.hanOpen === null || row.hanOpen === row.hanClosed).toBe(true);
    }
    expect(
      yakumanRows
        .filter(row => row.yakumanMultiplier === 2)
        .map(row => row.hanClosed),
    ).toEqual([26, 26, 26, 26]);
  });

  it('gives every han row at least one declaration value', () => {
    const declared = hanRows.filter(row => row.group !== 'special');
    const special = hanRows.filter(row => row.group === 'special');

    for (const row of declared) {
      expect(row.yakumanMultiplier).toBe(0);
      expect(row.hanClosed).not.toBeNull();
      expect(row.hanOpen === null || row.hanOpen <= row.hanClosed!).toBe(true);
    }
    for (const row of special) {
      expect([row.hanClosed, row.hanOpen]).toEqual([null, null]);
    }
  });

  it('puts each han row in the group of its closed value', () => {
    const grouped = hanRows.filter(row => row.group !== 'special');
    expect(grouped.map(row => row.group)).toEqual(
      grouped.map(row => `${String(row.hanClosed)}han`),
    );
    expect(grouped.map(row => row.group)).toContain('6han');
  });

  it('keeps the variants the engine union cannot express', () => {
    const variants = YAKU_ROWS.filter(row => 'name' in row).map(
      row => row.name.zh,
    );
    expect(variants).toEqual([
      '国士无双十三面',
      '四暗刻单骑',
      '纯正九莲宝灯',
      '流局满贯',
    ]);
  });

  it('draws a complete example hand for every declared row', () => {
    // A kan keeps its fourth tile on the table, so it adds one face.
    for (const row of YAKU_ROWS.filter(entry => entry.group !== 'special')) {
      expect(row.example.groups.length).toBeGreaterThan(0);
      const groups = row.example.groups.map(group => parseTiles(group));
      const kans = groups.filter(group => group.length === 4).length;
      // A row without a winning tile illustrates the thirteen-sided wait.
      const expected = row.example.winning === undefined ? 13 : 14 + kans;
      expect(groups.flat()).toHaveLength(expected);
    }

    // 流局满貫 illustrates a discard line, not a winning hand.
    const specialRows = YAKU_ROWS.filter(entry => entry.group === 'special');
    expect(specialRows).toHaveLength(1);
    expect(
      specialRows.flatMap(row => row.example.groups.flatMap(parseTiles)),
    ).toHaveLength(13);
  });

  it('marks a winning tile inside every complete example hand', () => {
    const wins = YAKU_ROWS.flatMap(row =>
      row.example.winning === undefined
        ? []
        : [{ row, winning: row.example.winning }],
    );
    // 流局满貫 and 国士無双十三面 show no single winning tile.
    expect(wins).toHaveLength(YAKU_ROWS.length - 2);
    const contained = wins.map(({ row, winning }) =>
      row.example.groups.flatMap(parseTiles).includes(winning),
    );
    expect(contained.every(Boolean)).toBe(true);
  });
});
