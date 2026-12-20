import { describe, expect, it } from 'vitest';

import {
  akaDoraFor,
  basicPointsFor,
  limitFor,
  limitMultiplier,
  ruleOptionsFor,
  seatCount,
  seatsFor,
  SOUL_RULES,
  YAKUMAN_HAN,
  yakumanLimit,
} from './rules';

describe('雀魂 preset', () => {
  it('matches the 段位戦 rule configuration', () => {
    expect(SOUL_RULES).toEqual({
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
    });
  });

  it('hands out a fresh copy so a caller cannot mutate the preset', () => {
    const rules = ruleOptionsFor('yonma');
    rules.openTanyao = false;
    rules.doubleYakuman.daisuushii = false;
    expect(SOUL_RULES.openTanyao).toBe(true);
    expect(SOUL_RULES.doubleYakuman.daisuushii).toBe(true);
  });

  it('serves the same preset for both rule kinds', () => {
    expect(ruleOptionsFor('sanma')).toEqual(ruleOptionsFor('yonma'));
    expect(seatCount('sanma')).toBe(3);
    expect(seatCount('yonma')).toBe(4);
    expect(seatsFor('sanma')).toEqual(['east', 'south', 'west']);
    expect(seatsFor('yonma')).toEqual(['east', 'south', 'west', 'north']);
  });

  it('stocks red fives per rule kind', () => {
    expect(akaDoraFor('yonma')).toEqual({ manzu: 1, pinzu: 1, souzu: 1 });
    expect(akaDoraFor('sanma')).toEqual({ manzu: 0, pinzu: 1, souzu: 1 });
  });
});

describe('limit tiers', () => {
  it('leaves hands under the cap on the raw formula', () => {
    expect(basicPointsFor(1, 30, 0)).toBe(240);
    expect(limitFor(1, 30, 0)).toBeUndefined();
    expect(basicPointsFor(2, 30, 0)).toBe(480);
    expect(limitFor(2, 30, 0)).toBeUndefined();
  });

  it('caps 4 han 30 fu and 3 han 60 fu only when kiriage is enabled', () => {
    expect(basicPointsFor(4, 30, 0)).toBe(1920);
    expect(limitFor(4, 30, 0)).toBeUndefined();
    expect(basicPointsFor(3, 60, 0)).toBe(1920);
    expect(limitFor(3, 60, 0)).toBeUndefined();

    const kiriage = { ...SOUL_RULES, kiriageMangan: true };
    expect(basicPointsFor(4, 30, 0, kiriage)).toBe(2000);
    expect(limitFor(4, 30, 0, kiriage)).toBe('mangan');
    expect(basicPointsFor(3, 60, 0, kiriage)).toBe(2000);
    expect(limitFor(3, 60, 0, kiriage)).toBe('mangan');
  });

  it('caps 3 han 70 fu and 4 han 40 fu on fu alone', () => {
    expect(basicPointsFor(3, 70, 0)).toBe(2000);
    expect(limitFor(3, 70, 0)).toBe('mangan');
    expect(basicPointsFor(4, 40, 0)).toBe(2000);
    expect(limitFor(4, 40, 0)).toBe('mangan');
  });

  it('steps through the tiers', () => {
    expect([5, 6, 8, 11].map(han => basicPointsFor(han, 30, 0))).toEqual([
      2000, 3000, 4000, 6000,
    ]);
    expect([5, 6, 8, 11].map(han => limitFor(han, 30, 0))).toEqual([
      'mangan',
      'haneman',
      'baiman',
      'sanbaiman',
    ]);
  });

  it('treats 13 han as a single yakuman and never doubles by han count', () => {
    expect(basicPointsFor(13, 30, 0)).toBe(8000);
    expect(limitFor(13, 30, 0)).toBe('yakuman');
    expect(basicPointsFor(26, 30, 0)).toBe(8000);
    expect(limitFor(26, 30, 0)).toBe('yakuman');
    expect(
      basicPointsFor(13, 30, 0, { ...SOUL_RULES, kazoeYakuman: false }),
    ).toBe(6000);
    expect(limitFor(13, 30, 0, { ...SOUL_RULES, kazoeYakuman: false })).toBe(
      'sanbaiman',
    );
  });

  it('multiplies stacked yakuman and caps the stack at quadruple', () => {
    expect(YAKUMAN_HAN).toBe(13);
    expect(basicPointsFor(0, 0, 1)).toBe(8000);
    expect(basicPointsFor(0, 0, 2)).toBe(16000);
    expect(basicPointsFor(0, 0, 5)).toBe(32000);
    expect(limitFor(0, 0, 2)).toBe('double-yakuman');
    expect(limitFor(0, 0, 3)).toBe('triple-yakuman');
    expect(limitFor(0, 0, 5)).toBe('quadruple-yakuman');
  });

  it('maps a yakuman count onto the limit ids', () => {
    expect([1, 2, 3, 4, 7].map(yakumanLimit)).toEqual([
      'yakuman',
      'double-yakuman',
      'triple-yakuman',
      'quadruple-yakuman',
      'quadruple-yakuman',
    ]);
    expect(
      ([undefined, 'yakuman', 'double-yakuman', 'triple-yakuman'] as const).map(
        limitMultiplier,
      ),
    ).toEqual([0, 1, 2, 3]);
  });
});
