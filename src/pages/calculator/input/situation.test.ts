import { describe, expect, it } from 'vitest';

import { defaultRuleOptions } from '../input-state';
import { COMPLETE_HAND, sampleHand } from './hand-fixtures';
import { createHandState, isWinningTileSet } from './hand-state';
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

  it('disables options that cannot combine with the current flags', () => {
    const haitei = applySituationPatch(createHandState('yonma', RULES), {
      haitei: true,
    });
    expect(situationOptionStates(haitei).houtei.disabled).toBe(true);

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
