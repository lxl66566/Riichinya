/**
 * 点数表 generation: fu × han for 1-4 han plus the 満貫 tiers above.
 *
 * Payments are per payer and identical for 四麻 and 三麻; only the number of
 * payers differs, which `tsumoReceipt` accounts for.
 */
import type { LimitId, RuleKind } from './types';

export interface FuScoreRow {
  /** One cell per han from `minHan` to 4. */
  cells: readonly ScoreCell[];
  fu: number;
  /** Lowest han this fu value occurs with; 七対子 and 平和自摸 start at 2. */
  minHan: 1 | 2;
  note?: string;
}

/** Payments of one score. `childTsumo` holds the dealer and non-dealer shares. */
export interface ScoreAmounts {
  childRon: number;
  childTsumo: { dealer: number; nonDealer: number };
  dealerRon: number;
  /** Per-payer amount when the winner is the dealer. */
  dealerTsumo: number;
}

export interface ScoreCell {
  basicPoints: number;
  fu: number;
  han: number;
  /** Set when the fu × han product is capped at 満貫. */
  limit?: LimitId;
  values: ScoreAmounts;
}

export type ScoreTier =
  | 'baiman'
  | 'double-yakuman'
  | 'haneman'
  | 'mangan'
  | 'sanbaiman'
  | 'yakuman';

export interface TierScoreRow extends ScoreAmounts {
  basicPoints: number;
  /** null when the tier has no han count (extra yakuman from a multiplier). */
  hanMax: null | number;
  hanMin: null | number;
  tier: ScoreTier;
}

export const TIER_LABELS: Record<ScoreTier, string> = {
  baiman: '倍满',
  'double-yakuman': '二倍役满',
  haneman: '跳满',
  mangan: '满贯',
  sanbaiman: '三倍满',
  yakuman: '役满',
};

/** Fu values that occur in practice; 25 comes from 七対子 only. */
const FU_VALUES: readonly number[] = [
  20, 25, 30, 40, 50, 60, 70, 80, 90, 100, 110,
];

/** Fu values that only appear at 2 han or above. */
const FU_NOTES: Readonly<Record<number, string>> = {
  20: '仅平和自摸',
  25: '仅七対子',
};

const MANGAN_BASIC_POINTS = 2000;

const TIER_ROWS: readonly Omit<TierScoreRow, keyof ScoreAmounts>[] = [
  { basicPoints: 2000, hanMax: 5, hanMin: 5, tier: 'mangan' },
  { basicPoints: 3000, hanMax: 7, hanMin: 6, tier: 'haneman' },
  { basicPoints: 4000, hanMax: 10, hanMin: 8, tier: 'baiman' },
  { basicPoints: 6000, hanMax: 12, hanMin: 11, tier: 'sanbaiman' },
  { basicPoints: 8000, hanMax: null, hanMin: 13, tier: 'yakuman' },
  { basicPoints: 16000, hanMax: null, hanMin: null, tier: 'double-yakuman' },
];

/** Every individual payment rounds up to the next 100. */
const roundUpTo100 = (value: number): number => Math.ceil(value / 100) * 100;

export function buildFuScoreRows(): readonly FuScoreRow[] {
  return FU_VALUES.map(fu => {
    const minHan: 1 | 2 = fu === 20 || fu === 25 ? 2 : 1;
    const cells = Array.from({ length: 4 - minHan + 1 }, (_, index) =>
      cellOf(minHan + index, fu),
    );
    const note = FU_NOTES[fu];
    return note === undefined
      ? { cells, fu, minHan }
      : { cells, fu, minHan, note };
  });
}

export function buildTierScoreRows(): readonly TierScoreRow[] {
  return TIER_ROWS.map(row => {
    return {
      ...amountsOf(row.basicPoints),
      basicPoints: row.basicPoints,
      hanMax: row.hanMax,
      hanMin: row.hanMin,
      tier: row.tier,
    };
  });
}

/** Total a tsumo winner receives from all payers; 三麻 has one payer fewer. */
export function tsumoReceipt(
  values: ScoreAmounts,
  rule: RuleKind,
  dealer: boolean,
): number {
  if (dealer) {
    return values.dealerTsumo * (rule === 'sanma' ? 2 : 3);
  }
  const others = rule === 'sanma' ? 1 : 2;
  return values.childTsumo.dealer + values.childTsumo.nonDealer * others;
}

function amountsOf(basicPoints: number): ScoreAmounts {
  return {
    childRon: roundUpTo100(4 * basicPoints),
    childTsumo: {
      dealer: roundUpTo100(2 * basicPoints),
      nonDealer: roundUpTo100(basicPoints),
    },
    dealerRon: roundUpTo100(6 * basicPoints),
    dealerTsumo: roundUpTo100(2 * basicPoints),
  };
}

function cellOf(han: number, fu: number): ScoreCell {
  const uncapped = fu * 2 ** (han + 2);
  const basicPoints = Math.min(uncapped, MANGAN_BASIC_POINTS);
  const cell: ScoreCell = {
    basicPoints,
    fu,
    han,
    values: amountsOf(basicPoints),
  };
  return uncapped > MANGAN_BASIC_POINTS ? { ...cell, limit: 'mangan' } : cell;
}
