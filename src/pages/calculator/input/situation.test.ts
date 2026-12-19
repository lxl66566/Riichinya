import { describe, expect, it } from 'vitest';

import { defaultRuleOptions } from '../input-state';
import { COMPLETE_HAND, sampleHand } from './hand-fixtures';
import { createHandState, isWinningTileSet } from './hand-state';
import { makeMeld } from './melds';
import {
  applySituationPatch,
  situationOptionStates,
  switchRule,
} from './situation';

const RULES = defaultRuleOptions();

describe('situation consistency', () => {
  it('forces tsumo and honba 0 for tenhou/chiihou', () => {
    const tenhou = applySituationPatch(createHandState('yonma', RULES), {
      honba: 4,
      tenhou: true,
      winMethod: 'ron',
    });
    expect(tenhou.winMethod).toBe('tsumo');
    expect(tenhou.honba).toBe(0);
    expect(tenhou.from).toBeUndefined();

    const chiihou = applySituationPatch(createHandState('yonma', RULES), {
      chiihou: true,
    });
    expect(chiihou.tenhou).toBe(false);
    expect(chiihou.winMethod).toBe('tsumo');
  });

  it('forces ron for houtei and chankan', () => {
    const houtei = applySituationPatch(createHandState('yonma', RULES), {
      houtei: true,
      winMethod: 'tsumo',
    });
    expect(houtei.winMethod).toBe('ron');
    expect(houtei.from).toBeDefined();

    const chankan = applySituationPatch(createHandState('yonma', RULES), {
      chankan: true,
    });
    expect(chankan.winMethod).toBe('ron');
  });

  it('keeps double riichi implying riichi and clears ippatsu without riichi', () => {
    const input = applySituationPatch(sampleHand(COMPLETE_HAND), {
      ippatsu: true,
      riichiMode: 'double',
    });
    expect(input.riichi).toBe(true);
    expect(input.doubleRiichi).toBe(true);
    expect(input.ippatsu).toBe(true);

    const cleared = applySituationPatch(input, { riichiMode: 'none' });
    expect(cleared.riichi).toBe(false);
    expect(cleared.ippatsu).toBe(false);

    const ippatsuOnly = applySituationPatch(sampleHand(COMPLETE_HAND), {
      ippatsu: true,
      riichiMode: 'none',
    });
    expect(ippatsuOnly.ippatsu).toBe(false);
  });

  it('blocks ippatsu without riichi and hints only the tenhou conflict', () => {
    const plain = situationOptionStates(createHandState('yonma', RULES));
    expect(plain.ippatsu.disabled).toBe(true);
    expect(plain.ippatsu.hint).toBeUndefined();

    const riichi = applySituationPatch(createHandState('yonma', RULES), {
      riichiMode: 'riichi',
    });
    expect(situationOptionStates(riichi).ippatsu.disabled).toBe(false);

    const tenhou = applySituationPatch(riichi, { tenhou: true });
    expect(situationOptionStates(tenhou).ippatsu).toEqual({
      disabled: true,
      hint: 'ippatsu-tenhou',
    });
  });

  it('clears flags that cannot coexist with the toggled one', () => {
    const riichi = applySituationPatch(sampleHand(COMPLETE_HAND), {
      ippatsu: true,
      riichiMode: 'riichi',
    });
    const tenhou = applySituationPatch(riichi, { tenhou: true });
    expect(tenhou.riichi).toBe(false);
    expect(tenhou.doubleRiichi).toBe(false);
    expect(tenhou.ippatsu).toBe(false);

    const houtei = applySituationPatch(createHandState('yonma', RULES), {
      chankan: true,
      houtei: true,
    });
    expect(houtei.chankan).toBe(false);
    expect(houtei.houtei).toBe(true);

    const sanmaRiichi = applySituationPatch(
      applySituationPatch(createHandState('sanma', RULES), {
        ippatsu: true,
        riichiMode: 'riichi',
      }),
      { kita: 1 },
    );
    expect(sanmaRiichi.ippatsu).toBe(false);
  });

  it('disables riichi, tenhou and ippatsu when the hand has an open meld', () => {
    const open = makeMeld(sampleHand(COMPLETE_HAND), 'pon', [0, 1, 2]);
    expect(situationOptionStates(open).riichi).toEqual({
      disabled: true,
      hint: 'riichi-open-hand',
    });
    expect(situationOptionStates(open).tenhou).toEqual({
      disabled: true,
      hint: 'tenhou-meld',
    });
    expect(situationOptionStates(open).chiihou.disabled).toBe(true);

    const riichi = applySituationPatch(sampleHand(COMPLETE_HAND), {
      ippatsu: true,
      riichiMode: 'riichi',
    });
    const openRiichi = { ...riichi, melds: open.melds };
    expect(situationOptionStates(openRiichi).ippatsu).toEqual({
      disabled: true,
      hint: 'riichi-open-hand',
    });

    const ankan = makeMeld(
      sampleHand(['1m', '1m', '1m', '1m']),
      'ankan',
      [0, 1, 2, 3],
    );
    expect(situationOptionStates(ankan).riichi.disabled).toBe(false);
  });

  it('disables ippatsu after nuki kita and rinshan without a kan', () => {
    const sanmaRiichi = applySituationPatch(createHandState('sanma', RULES), {
      riichiMode: 'riichi',
    });
    const nuki = applySituationPatch(sanmaRiichi, { kita: 1 });
    expect(situationOptionStates(nuki).ippatsu).toEqual({
      disabled: true,
      hint: 'ippatsu-kita',
    });
    expect(situationOptionStates(nuki).rinshan.disabled).toBe(false);

    const plain = createHandState('yonma', RULES);
    expect(situationOptionStates(plain).rinshan).toEqual({
      disabled: true,
      hint: 'rinshan-kan',
    });
    const kan = makeMeld(
      sampleHand(['1m', '1m', '1m', '1m']),
      'ankan',
      [0, 1, 2, 3],
    );
    expect(situationOptionStates(kan).rinshan.disabled).toBe(false);
  });

  it('disables options that cannot combine with the current flags', () => {
    const haitei = applySituationPatch(createHandState('yonma', RULES), {
      haitei: true,
    });
    expect(situationOptionStates(haitei).houtei.disabled).toBe(true);
    expect(situationOptionStates(haitei).rinshan.disabled).toBe(true);

    const houtei = applySituationPatch(createHandState('yonma', RULES), {
      houtei: true,
    });
    expect(situationOptionStates(houtei).chankan).toEqual({
      disabled: true,
      hint: 'chankan-houtei',
    });

    const chankan = applySituationPatch(createHandState('yonma', RULES), {
      chankan: true,
    });
    expect(situationOptionStates(chankan).houtei).toEqual({
      disabled: true,
      hint: 'chankan-houtei',
    });

    const east = situationOptionStates(createHandState('yonma', RULES));
    expect(east.tenhou.disabled).toBe(false);
    expect(east.chiihou.disabled).toBe(true);

    const south = situationOptionStates(
      applySituationPatch(createHandState('yonma', RULES), {
        seatWind: 'south',
      }),
    );
    expect(south.tenhou.disabled).toBe(true);
    expect(south.chiihou.disabled).toBe(false);
  });

  it('clamps sanma state when the rule switches', () => {
    const input = applySituationPatch(sampleHand(COMPLETE_HAND), {
      kita: 2,
      seatWind: 'north',
    });
    const sanma = switchRule(input, 'sanma');
    expect(sanma.rule).toBe('sanma');
    expect(sanma.closedTiles).toHaveLength(0);
    expect(sanma.melds).toHaveLength(0);
    expect(sanma.seatWind).toBe('east');
    expect(sanma.kita).toBe(0);
    expect(isWinningTileSet(sanma)).toBe(false);
  });
});
