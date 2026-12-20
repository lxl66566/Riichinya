import { describe, expect, it } from 'vitest';

import { sampleHand } from './hand-fixtures';
import { canAddMeld, makeMeld, meldFromTiles, removeMeld } from './melds';

describe('melds', () => {
  it('builds chi from three consecutive picked tiles', () => {
    const input = sampleHand(['3m', '4m', '5m', '1p']);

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
      meldFromTiles(sampleHand(['1z', '2z', '3z']), 'chi', [0, 1, 2]),
    ).toBeUndefined();
  });

  it('moves the picked tiles out of the concealed hand', () => {
    const input = sampleHand(['3m', '4m', '5m', '1p']);
    const made = makeMeld(input, 'chi', [0, 1, 2]);

    expect(made.closedTiles).toEqual(['1p']);
    expect(made.melds).toHaveLength(1);
    // The pick is part of the hand until the meld is built.
    expect(makeMeld(input, 'chi', [0, 1, 3])).toBe(input);
  });

  it('rejects chi outright in sanma', () => {
    const sanma = sampleHand(['3p', '4p', '5p', '1p'], 'sanma');

    expect(meldFromTiles(sanma, 'chi', [0, 1, 2])).toBeUndefined();
    expect(canAddMeld(sanma, 'chi')).toEqual({
      disabled: true,
      hint: 'sanma-no-chi',
    });
    expect(canAddMeld(sanma, 'pon').disabled).toBe(false);
    expect(meldFromTiles(sanma, 'pon', [0, 1, 2])).toBeUndefined();
  });

  it('builds pon and the kan shapes from identical picks', () => {
    const input = sampleHand(['1p', '7p', '7p', '7p', '7p']);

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
    const input = sampleHand([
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

  it('returns the meld tiles to the concealed hand when removed', () => {
    const input = sampleHand(['3m', '4m', '5m', '9m', '1p']);
    const made = makeMeld(input, 'chi', [0, 1, 2]);
    const removed = removeMeld(made, 0);

    expect(removed.melds).toEqual([]);
    expect(removed.closedTiles).toEqual(['3m', '4m', '5m', '9m', '1p']);
  });

  it('returns all four tiles of a removed kan', () => {
    const input = sampleHand(['7p', '7p', '7p', '7p', '1m']);
    const made = makeMeld(input, 'ankan', [1, 2, 3, 4]);
    const removed = removeMeld(made, 0);

    expect(removed.melds).toEqual([]);
    expect(removed.closedTiles).toEqual(['1m', '7p', '7p', '7p', '7p']);
  });

  it('ignores a missing meld index', () => {
    const input = sampleHand(['1m']);
    expect(removeMeld(input, 0)).toBe(input);
  });
});
