import { describe, expect, it } from 'vitest';

import {
  buildFuScoreRows,
  buildTierScoreRows,
  type FuScoreRow,
  tsumoReceipt,
} from './score-table';

const rows = buildFuScoreRows();
const tiers = buildTierScoreRows();

function cellOf(fu: number, han: number) {
  const row = rowOf(fu);
  const cell = row.cells[han - row.minHan];
  if (cell === undefined) {
    throw new Error(`Missing ${String(fu)} fu ${String(han)} han cell`);
  }
  return cell;
}

function rowOf(fu: number): FuScoreRow {
  const row = rows.find(candidate => candidate.fu === fu);
  if (row === undefined) {
    throw new Error(`Missing ${String(fu)} fu row`);
  }
  return row;
}

function tierOf(tier: string) {
  const row = tiers.find(candidate => candidate.tier === tier);
  if (row === undefined) {
    throw new Error(`Missing ${tier} tier`);
  }
  return row;
}

describe('fu rows', () => {
  it('lists the fu values that occur in practice', () => {
    expect(rows.map(row => row.fu)).toEqual([
      20, 25, 30, 40, 50, 60, 70, 80, 90, 100, 110,
    ]);
  });

  it('covers 1-4 han above the lowest reachable han', () => {
    for (const row of rows) {
      expect(row.cells.map(cell => cell.han)).toEqual(
        Array.from(
          { length: 4 - row.minHan + 1 },
          (_, index) => row.minHan + index,
        ),
      );
    }
    expect(rows.filter(row => row.minHan === 2).map(row => row.fu)).toEqual([
      20, 25,
    ]);
  });

  it('rounds every payment up to 100', () => {
    for (const row of rows) {
      for (const cell of row.cells) {
        for (const amount of [
          cell.values.childRon,
          cell.values.childTsumo.dealer,
          cell.values.childTsumo.nonDealer,
          cell.values.dealerRon,
          cell.values.dealerTsumo,
        ]) {
          expect(amount % 100).toBe(0);
        }
      }
    }
  });
});

describe('score table regression values', () => {
  it('matches the 四麻 child ron spot values', () => {
    expect(cellOf(30, 1).values.childRon).toBe(1000);
    expect(cellOf(30, 2).values.childRon).toBe(2000);
    expect(cellOf(30, 3).values.childRon).toBe(3900);
    expect(cellOf(25, 3).values.childRon).toBe(3200);
    expect(cellOf(30, 4).values.childRon).toBe(7700);
    expect(cellOf(20, 2).values.childRon).toBe(1300);
    expect(cellOf(30, 1).values.dealerRon).toBe(1500);
  });

  it('matches the 四麻 tsumo split spot values', () => {
    expect(cellOf(20, 4).values.childTsumo).toEqual({
      dealer: 2600,
      nonDealer: 1300,
    });
    expect(cellOf(40, 2).values.childTsumo).toEqual({
      dealer: 1300,
      nonDealer: 700,
    });
    expect(cellOf(30, 1).values.dealerTsumo).toBe(500);
  });

  it('caps fu × han products at the 満貫 base', () => {
    const capped = cellOf(40, 4);
    expect(capped.basicPoints).toBe(2000);
    expect(capped.limit).toBe('mangan');
    expect(capped.values.childRon).toBe(8000);
    expect(capped.values.dealerRon).toBe(12000);

    expect(cellOf(70, 3).basicPoints).toBe(2000);
    expect(cellOf(30, 4).limit).toBeUndefined();
    expect(cellOf(110, 1).basicPoints).toBe(110 * 8);
  });
});

describe('tier rows', () => {
  it('matches the published tier payments', () => {
    expect(tierOf('mangan')).toMatchObject({
      basicPoints: 2000,
      childRon: 8000,
      childTsumo: { dealer: 4000, nonDealer: 2000 },
      dealerRon: 12000,
      dealerTsumo: 4000,
      hanMax: 5,
      hanMin: 5,
    });
    expect(tierOf('haneman')).toMatchObject({
      childRon: 12000,
      childTsumo: { dealer: 6000, nonDealer: 3000 },
      dealerRon: 18000,
    });
    expect(tierOf('baiman')).toMatchObject({
      childRon: 16000,
      childTsumo: { dealer: 8000, nonDealer: 4000 },
      dealerRon: 24000,
    });
    expect(tierOf('sanbaiman')).toMatchObject({
      childRon: 24000,
      childTsumo: { dealer: 12000, nonDealer: 6000 },
      dealerRon: 36000,
    });
    expect(tierOf('yakuman')).toMatchObject({
      childRon: 32000,
      childTsumo: { dealer: 16000, nonDealer: 8000 },
      dealerRon: 48000,
    });
    expect(tierOf('double-yakuman')).toMatchObject({
      childRon: 64000,
      childTsumo: { dealer: 32000, nonDealer: 16000 },
      dealerRon: 96000,
    });
  });

  it('has no gaps in the han ranges', () => {
    const counted = tiers.filter(
      row => row.hanMin !== null && row.hanMax !== null,
    );
    for (let index = 1; index < counted.length; index += 1) {
      const previous = counted[index - 1]!;
      const current = counted[index]!;
      expect(current.hanMin).toBe(previous.hanMax! + 1);
    }
    expect(tierOf('yakuman').hanMin).toBe(13);
    expect(tierOf('double-yakuman').hanMin).toBeNull();
  });
});

describe('tsumoReceipt', () => {
  it('counts every payer of the mode', () => {
    const yakuman = tierOf('yakuman');
    expect(tsumoReceipt(yakuman, 'yonma', false)).toBe(32000);
    expect(tsumoReceipt(yakuman, 'sanma', false)).toBe(24000);
    expect(tsumoReceipt(yakuman, 'yonma', true)).toBe(48000);
    expect(tsumoReceipt(yakuman, 'sanma', true)).toBe(32000);
  });

  it('keeps the 満貫 amounts identical for both modes', () => {
    const mangan = tierOf('mangan');
    expect(mangan.childRon).toBe(8000);
    expect(tsumoReceipt(mangan, 'sanma', false)).toBe(6000);
  });
});
