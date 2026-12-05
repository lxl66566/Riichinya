import { describe, expect, it } from 'vitest';

import type { Tile } from '../../../core/types';
import { defaultRuleOptions } from '../input-state';
import {
  type HandState,
  akaDoraCount,
  appendTile,
  appendTiles,
  applySituationPatch,
  canAddTile,
  canAddMeld,
  canSetIndicator,
  canToggleRedFive,
  canToggleRedSelection,
  clearHandInput,
  createHandState,
  handTileCount,
  isHandComplete,
  isTileLegal,
  isWinningTileSet,
  makeMeld,
  markWinningTile,
  meldFromTiles,
  remainingTiles,
  removeClosedTiles,
  removeLastTile,
  removeTile,
  situationOptionStates,
  switchRule,
  toggleRedFive,
  toggleRedSelection,
} from './hand';
import { validateHandInput } from './validate';

const RULES = defaultRuleOptions();

function hand(
  tiles: readonly Tile[],
  rule: 'sanma' | 'yonma' = 'yonma',
): HandState {
  return appendTiles(createHandState(rule, RULES), tiles);
}

const COMPLETE: readonly Tile[] = [
  '1m',
  '1m',
  '1m',
  '2m',
  '3m',
  '4m',
  '5m',
  '6m',
  '7m',
  '8m',
  '9m',
  '1p',
  '2p',
  '3p',
];

describe('appendTile', () => {
  it('fills the concealed hand and makes the fourteenth tile the winning one', () => {
    const input = hand(COMPLETE);

    expect(input.closedTiles).toHaveLength(13);
    expect(input.winningTile).toBe('3p');
    expect(isWinningTileSet(input)).toBe(true);
    expect(handTileCount(input)).toBe(14);
    expect(isHandComplete(input)).toBe(true);
    expect(remainingTiles(input)).toBe(0);
    expect(input.closedTiles).not.toContain('3p');
  });

  it('keeps a fresh hand empty and counts every missing tile', () => {
    const input = createHandState('yonma', RULES);

    expect(isWinningTileSet(input)).toBe(false);
    expect(handTileCount(input)).toBe(0);
    expect(remainingTiles(input)).toBe(14);
  });

  it('keeps a kan hand enterable and moves the old winning tile back', () => {
    const input = appendTile(hand(COMPLETE), '9s');

    expect(isWinningTileSet(input)).toBe(true);
    expect(input.winningTile).toBe('9s');
    // The previous winning tile joins the concealed hand instead of being lost.
    expect(input.closedTiles).toHaveLength(14);
    expect(input.closedTiles).toContain('3p');
    expect(handTileCount(input)).toBe(15);
  });

  it('rejects a fifth copy, counting dora indicators as physical copies', () => {
    const four = hand(['5s', '5s', '5s', '5s']);
    expect(four.closedTiles).toHaveLength(4);
    expect(appendTile(four, '5s').closedTiles).toHaveLength(4);

    const withIndicator: HandState = {
      ...hand(['1m', '1m']),
      doraIndicators: ['1m'],
    };
    expect(canAddTile(withIndicator, '1m')).toBe(true);
    expect(
      canAddTile(
        { ...withIndicator, closedTiles: [...withIndicator.closedTiles, '1m'] },
        '1m',
      ),
    ).toBe(false);
  });

  it('rejects tiles that the rule does not use', () => {
    expect(isTileLegal('2m', 'sanma')).toBe(false);
    expect(isTileLegal('1m', 'sanma')).toBe(true);
    expect(isTileLegal('5p', 'sanma')).toBe(true);
    expect(appendTile(hand([], 'sanma'), '5m').closedTiles).toHaveLength(0);
    expect(isTileLegal('0m', 'sanma')).toBe(false);
  });
});

describe('remove and mark', () => {
  it('removes concealed tiles and the winning tile', () => {
    const input = hand(COMPLETE);
    const withoutWinning = removeTile(input, { kind: 'winning' });
    expect(isWinningTileSet(withoutWinning)).toBe(false);
    expect(handTileCount(withoutWinning)).toBe(13);

    const withoutFirst = removeTile(withoutWinning, {
      index: 0,
      kind: 'closed',
    });
    expect(withoutFirst.closedTiles).toHaveLength(12);
    expect(removeLastTile(withoutWinning).closedTiles).toHaveLength(12);
  });

  it('moves the winning marker without duplicating the tile', () => {
    const input = hand(COMPLETE);
    const index = input.closedTiles.indexOf('2p');
    const marked = markWinningTile(input, index);

    expect(marked.winningTile).toBe('2p');
    expect(marked.closedTiles).not.toContain('2p');
    expect(marked.closedTiles).toContain('3p');
    expect(handTileCount(marked)).toBe(14);
    expect(marked.closedTiles).toHaveLength(13);
  });

  it('toggles a five between plain and red only when the copy exists', () => {
    const input = hand(['5p', '1p']);
    const index = input.closedTiles.indexOf('5p');
    const red = toggleRedFive(input, { index, kind: 'closed' });

    expect(red.closedTiles).toContain('0p');
    expect(
      canToggleRedFive(hand(['5p', '0p']), {
        index: hand(['5p', '0p']).closedTiles.indexOf('5p'),
        kind: 'closed',
      }),
    ).toBe(false);
    expect(canToggleRedFive(hand(['1z']), { index: 0, kind: 'closed' })).toBe(
      false,
    );
    expect(akaDoraCount(red)).toBe(1);
    expect(akaDoraCount(input)).toBe(0);
    const back = toggleRedFive(red, {
      index: red.closedTiles.indexOf('0p'),
      kind: 'closed',
    });
    expect(back.closedTiles).toContain('5p');
    expect(akaDoraCount(back)).toBe(0);
    expect(hand(['0p']).closedTiles).toHaveLength(1);
    expect(appendTile(hand(['0p']), '0p').closedTiles).toHaveLength(1);
  });
});

describe('melds', () => {
  it('builds chi from three consecutive picked tiles', () => {
    const input = hand(['3m', '4m', '5m', '1p']);

    expect(meldFromTiles(input, 'chi', [0, 1, 2])).toEqual({
      calledIndex: 0,
      from: 'north',
      kind: 'chi',
      tiles: ['3m', '4m', '5m'],
    });
    // Gaps, duplicated picks and honours are not a run.
    expect(meldFromTiles(input, 'chi', [0, 1, 3])).toBeUndefined();
    expect(meldFromTiles(input, 'chi', [0, 0, 1])).toBeUndefined();
    expect(
      meldFromTiles(hand(['1z', '2z', '3z']), 'chi', [0, 1, 2]),
    ).toBeUndefined();
  });

  it('moves the picked tiles out of the concealed hand', () => {
    const input = hand(['3m', '4m', '5m', '1p']);
    const made = makeMeld(input, 'chi', [0, 1, 2]);

    expect(made.closedTiles).toEqual(['1p']);
    expect(made.melds).toHaveLength(1);
    // The pick is part of the hand until the meld is built.
    expect(makeMeld(input, 'chi', [0, 1, 3])).toBe(input);
  });

  it('rejects chi outright in sanma', () => {
    const sanma = hand(['3p', '4p', '5p', '1p'], 'sanma');

    expect(meldFromTiles(sanma, 'chi', [0, 1, 2])).toBeUndefined();
    expect(canAddMeld(sanma, 'chi')).toEqual({
      disabled: true,
      hint: 'sanma-no-chi',
    });
    expect(canAddMeld(sanma, 'pon').disabled).toBe(false);
    expect(meldFromTiles(sanma, 'pon', [0, 1, 2])).toBeUndefined();
  });

  it('builds pon and the kan shapes from identical picks', () => {
    const input = hand(['1p', '7p', '7p', '7p', '7p']);

    expect(meldFromTiles(input, 'pon', [1, 2, 3])?.tiles).toEqual([
      '7p',
      '7p',
      '7p',
    ]);
    expect(meldFromTiles(input, 'daiminkan', [1, 2, 3, 4])?.tiles).toHaveLength(
      4,
    );
    expect(
      meldFromTiles(input, 'shouminkan', [1, 2, 3, 4])?.tiles,
    ).toHaveLength(4);
    expect(meldFromTiles(input, 'ankan', [1, 2, 3, 4])).toEqual({
      kind: 'ankan',
      tiles: ['7p', '7p', '7p', '7p'],
    });
    expect(meldFromTiles(input, 'pon', [0, 1, 2])).toBeUndefined();
    // The picked size decides which kind can be built.
    expect(meldFromTiles(input, 'pon', [1, 2, 3, 4])).toBeUndefined();
  });

  it('caps the meld count', () => {
    const input = hand([
      '1p',
      '1p',
      '1p',
      '2p',
      '2p',
      '2p',
      '3p',
      '3p',
      '3p',
      '4p',
      '4p',
      '4p',
      '5p',
      '5p',
      '5p',
    ]);
    let current = input;
    for (let built = 0; built < 4; built += 1) {
      current = makeMeld(current, 'pon', [0, 1, 2]);
    }
    expect(current.melds).toHaveLength(4);
    expect(meldFromTiles(current, 'pon', [0, 1, 2])).toBeUndefined();
  });
});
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

  it('keeps double riichi implying riichi and blocks ippatsu without it', () => {
    const input = applySituationPatch(hand(COMPLETE), {
      ippatsu: true,
      riichiMode: 'double',
    });
    expect(input.riichi).toBe(true);
    expect(input.doubleRiichi).toBe(true);

    const ippatsuOnly = applySituationPatch(hand(COMPLETE), {
      ippatsu: true,
      riichiMode: 'none',
    });
    expect(
      validateHandInput(ippatsuOnly, 'zh').map(issue => issue.code),
    ).toContain('ippatsu-needs-riichi');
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
    const input = applySituationPatch(hand(COMPLETE), {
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

describe('validateHandInput', () => {
  it('accepts a complete closed hand with a ron caller', () => {
    expect(validateHandInput(hand(COMPLETE), 'zh')).toEqual([]);
  });

  it('reports missing tiles, wrong callers and illegal flags', () => {
    const issues = validateHandInput(hand(['1m', '2m']), 'zh');
    expect(issues.some(issue => issue.level === 'error')).toBe(true);
    // The UI renders `message`, so it has to be the Chinese catalog text.
    expect(issues[0]?.message).toBe('和了需要 14 张牌，当前 3 张，副露 0 组');

    const noCaller = { ...hand(COMPLETE), from: undefined };
    expect(
      validateHandInput(noCaller, 'zh').map(issue => issue.code),
    ).toContain('ron-needs-discarder');

    const tsumoWithCaller = { ...hand(COMPLETE), winMethod: 'tsumo' as const };
    expect(
      validateHandInput(tsumoWithCaller, 'zh').map(issue => issue.code),
    ).toContain('tsumo-has-discarder');

    const bothFlags = {
      ...hand(COMPLETE),
      haitei: true,
      houtei: true,
      rinshan: true,
    };
    expect(validateHandInput(bothFlags, 'zh').length).toBeGreaterThan(0);
  });

  it('rejects illegal solidified chi callers', () => {
    const input = hand([
      '1m',
      '2m',
      '3m',
      '4m',
      '5m',
      '6m',
      '7m',
      '8m',
      '9m',
      '1p',
      '2p',
    ]);
    const made = makeMeld(input, 'chi', [0, 1, 2]);
    const meld = made.melds[0];
    expect(meld).toBeDefined();
    const illegal: HandState = {
      ...made,
      melds: meld === undefined ? [] : [{ ...meld, from: 'south' }],
    };
    expect(validateHandInput(illegal, 'zh').map(issue => issue.code)).toContain(
      'chi-wrong-caller',
    );
  });

  it('limits dora indicators and clears the hand', () => {
    const input = hand(['1m']);
    expect(canSetIndicator(input, 'dora', 0, '9p')).toBe(true);
    expect(canSetIndicator(input, 'ura', 5, '9p')).toBe(false);
    expect(clearHandInput(input).closedTiles).toHaveLength(0);
  });
});

describe('tile selection', () => {
  it('drops the picked concealed tiles', () => {
    const input = hand(['1m', '2m', '3m', '4m']);

    expect(removeClosedTiles(input, [1, 3]).closedTiles).toEqual(['1m', '3m']);
    expect(removeClosedTiles(input, []).closedTiles).toEqual(input.closedTiles);
  });

  it('turns the picked fives red and back', () => {
    const input = hand(['5p', '5p', '1p']);

    expect(canToggleRedSelection(input, [1, 2])).toBe(true);
    expect(canToggleRedSelection(input, [0])).toBe(false);

    // One red five exists per suit, so only the first pick flips.
    const red = toggleRedSelection(input, [1, 2]);
    expect(akaDoraCount(red)).toBe(1);

    const plain = toggleRedSelection(red, [1, 2]);
    expect(akaDoraCount(plain)).toBe(0);
    expect(plain.closedTiles).toEqual(input.closedTiles);
  });
});
