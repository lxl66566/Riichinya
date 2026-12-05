import type { Limit, Ruleset } from 'riichi-score';

import { AKA_SUITS } from './tiles';
import type { Direction, LimitId, RuleKind, RuleOptions } from './types';

/** Han printed for a single yakuman; a stacked hand sums the multiplier. */
export const YAKUMAN_HAN = 13;

/** Base points of a single yakuman, before the multiplier. */
const YAKUMAN_BASE = 8000;

/** Capped base points by tier. */
const MANGAN_BASE = 2000;
const HANEMAN_BASE = 3000;
const BAIMAN_BASE = 4000;
const SANBAIMAN_BASE = 6000;

/** 雀魂 段位戦 local rules; identical for yonma and sanma (rules-spec §1). */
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
  if (yakumanMultiplier > 0) return YAKUMAN_BASE * yakumanMultiplier;
  if (han >= 13 && rules.kazoeYakuman) return YAKUMAN_BASE;
  if (han >= 11) return SANBAIMAN_BASE;
  if (han >= 8) return BAIMAN_BASE;
  if (han >= 6) return HANEMAN_BASE;
  if (han >= 5) return MANGAN_BASE;
  if (rules.kiriageMangan && isKiriageMangan(han, fu)) return MANGAN_BASE;
  // 4 han at 40+ fu and 3 han at 70+ fu also exceed the cap.
  return Math.min(fu * 2 ** (han + 2), MANGAN_BASE);
}

/** Tier a hand is capped at, or `undefined` when the raw formula applies. */
export function limitFor(
  han: number,
  fu: number,
  yakumanMultiplier: number,
  rules: RuleOptions = SOUL_RULES,
): LimitId | undefined {
  if (yakumanMultiplier > 0) return yakumanLimit(yakumanMultiplier);
  if (han >= 13 && rules.kazoeYakuman) return 'yakuman';
  if (han >= 11) return 'sanbaiman';
  if (han >= 8) return 'baiman';
  if (han >= 6) return 'haneman';
  if (han >= 5) return 'mangan';
  if (rules.kiriageMangan && isKiriageMangan(han, fu)) return 'mangan';
  return fu * 2 ** (han + 2) > MANGAN_BASE ? 'mangan' : undefined;
}

/** Payout multiplier of a limit; zero for an ordinary hand. */
export function limitMultiplier(limit: Limit | undefined): number {
  if (limit === 'quadruple-yakuman') return 4;
  if (limit === 'triple-yakuman') return 3;
  if (limit === 'double-yakuman') return 2;
  if (limit === 'yakuman') return 1;
  return 0;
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
  if (count >= 4) return 'quadruple-yakuman';
  if (count === 3) return 'triple-yakuman';
  if (count === 2) return 'double-yakuman';
  return 'yakuman';
}

function isKiriageMangan(han: number, fu: number): boolean {
  return (han === 4 && fu === 30) || (han === 3 && fu === 60);
}
