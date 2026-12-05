import type { FuReason } from 'riichi-score';
import { describe, expect, it } from 'vitest';

import { FU_SECTIONS, fuLabel, type FuRule } from './fu-table';

/** Every reason the engine can emit; extra keys break the build. */
const REASONS: Record<FuReason, true> = {
  base: true,
  chiitoitsu: true,
  'closed kan of simples': true,
  'closed kan of terminals/honors': true,
  'closed ron': true,
  'closed triplet of simples': true,
  'closed triplet of terminals/honors': true,
  'double wind pair': true,
  'kanchan wait': true,
  'open kan of simples': true,
  'open kan of terminals/honors': true,
  'open triplet of simples': true,
  'open triplet of terminals/honors': true,
  'penchan wait': true,
  'tanki wait': true,
  tsumo: true,
  'yakuhai pair': true,
};

const rules: readonly FuRule[] = FU_SECTIONS.flatMap(section => [
  ...section.rows,
]);

function ruleOf(reason: FuReason): FuRule {
  const rule = rules.find(candidate => candidate.reason === reason);
  if (rule === undefined) {
    throw new Error(`Missing ${reason} fu rule`);
  }
  return rule;
}

describe('fuLabel', () => {
  it('labels every reason the engine emits', () => {
    for (const reason of Object.keys(REASONS)) {
      expect(fuLabel(reason as FuReason)).not.toBe('');
    }
  });

  it('matches the row that carries the reason', () => {
    for (const rule of rules) {
      if (rule.reason === undefined) {
        continue;
      }
      expect(fuLabel(rule.reason)).toBe(rule.label);
    }
  });
});

describe('FU_SECTIONS', () => {
  it('groups the components once each', () => {
    expect(FU_SECTIONS.map(section => section.id)).toEqual([
      'base',
      'win',
      'wait',
      'pair',
      'group',
    ]);
    for (const section of FU_SECTIONS) {
      expect(section.rows.length).toBeGreaterThan(0);
    }
  });

  it('keeps the fixed totals from the rules', () => {
    expect(ruleOf('base').fu).toBe(20);
    expect(ruleOf('base').fixed).toBe(true);
    expect(ruleOf('chiitoitsu').fu).toBe(25);
    expect(ruleOf('chiitoitsu').fixed).toBe(true);
  });

  it('keeps the added fu from the rules', () => {
    expect(ruleOf('closed ron').fu).toBe(10);
    expect(ruleOf('tsumo').fu).toBe(2);
    expect(ruleOf('tanki wait').fu).toBe(2);
    expect(ruleOf('kanchan wait').fu).toBe(2);
    expect(ruleOf('penchan wait').fu).toBe(2);
    expect(ruleOf('yakuhai pair').fu).toBe(2);
    expect(ruleOf('double wind pair').fu).toBe(4);
  });

  it('keeps the triplet and kan values', () => {
    expect(
      [
        'open triplet of simples',
        'closed triplet of simples',
        'open kan of simples',
        'closed kan of simples',
        'open triplet of terminals/honors',
        'closed triplet of terminals/honors',
        'open kan of terminals/honors',
        'closed kan of terminals/honors',
      ].map(reason => ruleOf(reason as FuReason).fu),
    ).toEqual([2, 4, 8, 16, 4, 8, 16, 32]);
  });

  it('describes the fixed 20 and 30 fu hands', () => {
    const labels = rules.map(rule => rule.label);
    expect(labels).toContain('平和自摸');
    expect(labels).toContain('食い平和形');
  });
});
