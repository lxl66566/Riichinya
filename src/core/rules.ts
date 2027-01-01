import type { Limit, Ruleset } from 'riichi-score';

import { AKA_SUITS } from './tiles';
import type { Direction, LimitId, RuleKind, RuleOptions } from './types';

/** Han printed for a single yakuman; a stacked hand sums the multiplier. */
export const YAKUMAN_HAN = 13;

/** Base points of a single yakuman, before the multiplier. */
export const YAKUMAN_BASE = 8000;

/** Largest yakuman stack the limit tiers and point table cover. */
export const MAX_YAKUMAN_MULTIPLIER = 4;

/** Capped base points of each limit tier. */
export const MANGAN_BASE = 2000;
export const HANEMAN_BASE = 3000;
export const BAIMAN_BASE = 4000;
export const SANBAIMAN_BASE = 6000;

/** 雀魂 段位戦 local rules; identical for yonma and sanma. */
export const SOUL_RULES: RuleOptions = {
  doubleWindPairFu: 4,
  doubleYakuman: {
    daisuushii: true,
    junseiChuuren: true,
    kokushi13Wait: true,
    suuankouTanki: true,
  },
  kansaiChiitoitsu: false,
  kazoeYakuman: true,
  kiriageMangan: false,
  openPinfuMinimumFu: 30,
  openTanyao: true,
};

const SEATS: Record<RuleKind, readonly Direction[]> = {
  sanma: ['east', 'south', 'west'],
  yonma: ['east', 'south', 'west', 'north'],
};

/** Round-wind ladder a session cycles through; prefixes of the seat order. */
export type WindCycle =
  | 'east'
  | 'east-south'
  | 'east-south-west'
  | 'east-south-west-north';

/** Winds of each cycle, in turn order; the cycle repeats from its first wind. */
export const WIND_CYCLE_WINDS: Record<WindCycle, readonly Direction[]> = {
  east: ['east'],
  'east-south': ['east', 'south'],
  'east-south-west': ['east', 'south', 'west'],
  'east-south-west-north': ['east', 'south', 'west', 'north'],
};

export const WIND_CYCLES = [
  'east',
  'east-south',
  'east-south-west',
  'east-south-west-north',
] as const satisfies readonly WindCycle[];

/** Wind cycles each rule kind offers; sanma has no north round. */
export const RULE_WIND_CYCLES: Record<RuleKind, readonly WindCycle[]> = {
  sanma: ['east', 'east-south', 'east-south-west'],
  yonma: WIND_CYCLES,
};

/** Wind cycle a session starts on: the rule's full seat ladder. */
export const DEFAULT_WIND_CYCLE: Record<RuleKind, WindCycle> = {
  sanma: 'east-south-west',
  yonma: 'east-south-west-north',
};

/** One capped han tier; `hanMin` is the lowest han that reaches the tier. */
interface HanTier {
  base: number;
  hanMin: number;
  limit: LimitId;
}

const MANGAN_TIER: HanTier = {
  base: MANGAN_BASE,
  hanMin: 5,
  limit: 'mangan',
};

/**
 * Han ladder above the raw formula, ascending by minimum han. The yakuman row
 * is reached only by kazoe; without it, 13+ han stops at sanbaiman.
 */
const HAN_TIERS: readonly HanTier[] = [
  MANGAN_TIER,
  { base: HANEMAN_BASE, hanMin: 6, limit: 'haneman' },
  { base: BAIMAN_BASE, hanMin: 8, limit: 'baiman' },
  { base: SANBAIMAN_BASE, hanMin: 11, limit: 'sanbaiman' },
  { base: YAKUMAN_BASE, hanMin: 13, limit: 'yakuman' },
];

/** Yakuman stacking tiers, ascending by payout multiplier. */
interface YakumanTier {
  limit: Limit;
  /** Payout multiplier, also the yakuman stack count this tier pays. */
  multiplier: number;
}

const YAKUMAN_TIERS: readonly YakumanTier[] = [
  { limit: 'yakuman', multiplier: 1 },
  { limit: 'double-yakuman', multiplier: 2 },
  { limit: 'triple-yakuman', multiplier: 3 },
  { limit: 'quadruple-yakuman', multiplier: 4 },
];

/** Red five stock per suit, in the shape `riichi-score` expects. */
export function akaDoraFor(rule: RuleKind): Ruleset['akaDora'] {
  return {
    manzu: AKA_SUITS[rule].includes('m') ? 1 : 0,
    pinzu: AKA_SUITS[rule].includes('p') ? 1 : 0,
    souzu: AKA_SUITS[rule].includes('s') ? 1 : 0,
  };
}

/**
 * Base points for a hand: `fu * 2 ** (han + 2)` capped by the tier table.
 * `yakumanMultiplier` is the stacked yakuman count, which the han count alone
 * cannot express.
 */
export function basicPointsFor(
  han: number,
  fu: number,
  yakumanMultiplier: number,
  rules: RuleOptions = SOUL_RULES,
): number {
  if (yakumanMultiplier > 0) {
    return YAKUMAN_BASE * Math.min(yakumanMultiplier, MAX_YAKUMAN_MULTIPLIER);
  }
  const tier = hanTierFor(han, fu, rules);
  return tier === undefined
    ? Math.min(fu * 2 ** (han + 2), MANGAN_BASE)
    : tier.base;
}

/** Base points of a capped hand, or `undefined` for an ordinary hand. */
export function limitBase(limit: LimitId | undefined): number | undefined {
  switch (limit) {
    case 'baiman':
      return BAIMAN_BASE;
    case 'double-yakuman':
      return YAKUMAN_BASE * 2;
    case 'haneman':
      return HANEMAN_BASE;
    case 'mangan':
      return MANGAN_BASE;
    case 'quadruple-yakuman':
      return YAKUMAN_BASE * 4;
    case 'sanbaiman':
      return SANBAIMAN_BASE;
    case 'triple-yakuman':
      return YAKUMAN_BASE * 3;
    case undefined:
      return undefined;
    case 'yakuman':
      return YAKUMAN_BASE;
  }
}

/** Tier a hand is capped at, or `undefined` when the raw formula applies. */
export function limitFor(
  han: number,
  fu: number,
  yakumanMultiplier: number,
  rules: RuleOptions = SOUL_RULES,
): LimitId | undefined {
  if (yakumanMultiplier > 0) return yakumanLimit(yakumanMultiplier);
  return hanTierFor(han, fu, rules)?.limit;
}

/** Payout multiplier of a limit; zero for an ordinary hand. */
export function limitMultiplier(limit: LimitId | undefined): number {
  return YAKUMAN_TIERS.find(tier => tier.limit === limit)?.multiplier ?? 0;
}

/** The 雀魂 preset for either rule kind; a fresh copy so callers cannot share state. */
export function ruleOptionsFor(_rule: RuleKind): RuleOptions {
  return { ...SOUL_RULES, doubleYakuman: { ...SOUL_RULES.doubleYakuman } };
}

/** Players dealt into the rule kind. */
export function seatCount(rule: RuleKind): 3 | 4 {
  return rule === 'sanma' ? 3 : 4;
}

/** Seats that exist in the rule kind, in turn order. */
export function seatsFor(rule: RuleKind): readonly Direction[] {
  return SEATS[rule];
}

/** Limit tier for a stack of `count` yakuman, capped at quadruple. */
export function yakumanLimit(count: number): Limit {
  return (
    YAKUMAN_TIERS.findLast(tier => tier.multiplier <= count)?.limit ?? 'yakuman'
  );
}

/**
 * Tier a hand is capped at, or `undefined` when the raw formula applies.
 * Kiriage and a high-fu hand reach mangan below 5 han.
 */
function hanTierFor(
  han: number,
  fu: number,
  rules: RuleOptions,
): HanTier | undefined {
  const tier = HAN_TIERS.findLast(
    row => han >= row.hanMin && (row.limit !== 'yakuman' || rules.kazoeYakuman),
  );
  if (tier !== undefined) return tier;
  if (rules.kiriageMangan && isKiriageMangan(han, fu)) return MANGAN_TIER;
  // 4 han at 40+ fu and 3 han at 70+ fu also exceed the cap.
  return fu * 2 ** (han + 2) > MANGAN_BASE ? MANGAN_TIER : undefined;
}

function isKiriageMangan(han: number, fu: number): boolean {
  return (han === 4 && fu === 30) || (han === 3 && fu === 60);
}
