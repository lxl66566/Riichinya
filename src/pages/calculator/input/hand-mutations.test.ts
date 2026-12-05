import { describe, expect, it } from 'vitest';

import { defaultRuleOptions } from '../input-state';
import { COMPLETE_HAND, sampleHand } from './hand-fixtures';
import {
  appendTile,
  markWinningTile,
  removeClosedTiles,
  removeLastTile,
  removeTile,
} from './hand-mutations';
import {
  createHandState,
  handTileCount,
  isHandComplete,
  isWinningTileSet,
  remainingTiles,
  type HandState,
} from './hand-state';
import { canAddTile } from './tile-limits';
import { isTileLegal } from './tiles';

const RULES = defaultRuleOptions();

describe('appendTile', () => {
  it('fills the concealed hand and makes the fourteenth tile the winning one', () => {
    const input = sampleHand(COMPLETE_HAND);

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
    const input = appendTile(sampleHand(COMPLETE_HAND), '9s');

    expect(isWinningTileSet(input)).toBe(true);
    expect(input.winningTile).toBe('9s');
    // The previous winning tile joins the concealed hand instead of being lost.
    expect(input.closedTiles).toHaveLength(14);
    expect(input.closedTiles).toContain('3p');
    expect(handTileCount(input)).toBe(15);
  });

  it('rejects a fifth copy, counting dora indicators as physical copies', () => {
    const four = sampleHand(['5s', '5s', '5s', '5s']);
    expect(four.closedTiles).toHaveLength(4);
    expect(appendTile(four, '5s').closedTiles).toHaveLength(4);

    const withIndicator: HandState = {
      ...sampleHand(['1m', '1m']),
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
    expect(appendTile(sampleHand([], 'sanma'), '5m').closedTiles).toHaveLength(
      0,
    );
    expect(isTileLegal('0m', 'sanma')).toBe(false);
  });
});

describe('remove and mark', () => {
  it('removes concealed tiles and the winning tile', () => {
    const input = sampleHand(COMPLETE_HAND);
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
    const input = sampleHand(COMPLETE_HAND);
    const index = input.closedTiles.indexOf('2p');
    const marked = markWinningTile(input, index);

    expect(marked.winningTile).toBe('2p');
    expect(marked.closedTiles).not.toContain('2p');
    expect(marked.closedTiles).toContain('3p');
    expect(handTileCount(marked)).toBe(14);
    expect(marked.closedTiles).toHaveLength(13);
  });
});

describe('tile selection', () => {
  it('drops the picked concealed tiles', () => {
    const input = sampleHand(['1m', '2m', '3m', '4m']);

    expect(removeClosedTiles(input, [1, 3]).closedTiles).toEqual(['1m', '3m']);
    expect(removeClosedTiles(input, []).closedTiles).toEqual(input.closedTiles);
  });
});
