import { describe, expect, it } from 'vitest';

import { defaultRuleOptions } from '../input-state';
import { COMPLETE_HAND, sampleHand } from './hand-fixtures';
import {
  appendTile,
  appendTiles,
  appendTilesTracked,
  markWinningTile,
  removeClosedTiles,
  removeLastTile,
  removeSelectedTiles,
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
import { makeMeld } from './melds';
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

  it('keeps one pending kan tile and rejects tiles past the physical limit', () => {
    const input = appendTile(sampleHand(COMPLETE_HAND), '9s');

    expect(isWinningTileSet(input)).toBe(true);
    expect(input.winningTile).toBe('9s');
    // The previous winning tile joins the concealed hand instead of being lost.
    expect(input.closedTiles).toHaveLength(14);
    expect(input.closedTiles).toContain('3p');
    expect(handTileCount(input)).toBe(15);

    const overflow = appendTile(input, '1s');
    expect(overflow).toBe(input);
    expect(handTileCount(overflow)).toBe(15);
  });

  it('raises the physical limit by one per declared kan', () => {
    const kan = makeMeld(
      sampleHand(['1m', '1m', '1m', '1m']),
      'ankan',
      [0, 1, 2, 3],
    );
    const filled = appendTiles(kan, [
      '1p',
      '2p',
      '3p',
      '4p',
      '5p',
      '6p',
      '7p',
      '8p',
      '9p',
      '1s',
      '2s',
      '3s',
    ]);

    expect(kan.melds).toHaveLength(1);
    expect(handTileCount(filled)).toBe(12);
    expect(appendTile(filled, '4s')).toBe(filled);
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

  it('rejects a fifth copy when the appended tile replaces the winning tile', () => {
    const input = sampleHand([
      '5p',
      '5p',
      '5p',
      '1m',
      '2m',
      '3m',
      '4m',
      '5m',
      '6m',
      '7m',
      '8m',
      '9m',
      '1s',
      '5p',
    ]);
    expect(input.winningTile).toBe('5p');
    const next = appendTile(input, '5p');
    expect(next).toBe(input);
    expect(next.closedTiles).toHaveLength(13);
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

describe('appendTilesTracked', () => {
  it('reports the sorted slot each face of a run lands in', () => {
    const { landings, next } = appendTilesTracked(
      createHandState('yonma', RULES),
      ['3m', '2m', '1m'],
    );

    expect(next.closedTiles).toEqual(['1m', '2m', '3m']);
    expect(landings).toEqual([
      { slot: { index: 2, kind: 'closed' }, tile: '3m' },
      { slot: { index: 1, kind: 'closed' }, tile: '2m' },
      { slot: { index: 0, kind: 'closed' }, tile: '1m' },
    ]);
  });

  it('lands a copy after the copies already held', () => {
    const { landings } = appendTilesTracked(sampleHand(['1m']), ['1m', '9m']);

    expect(landings).toEqual([
      { slot: { index: 1, kind: 'closed' }, tile: '1m' },
      { slot: { index: 2, kind: 'closed' }, tile: '9m' },
    ]);
  });

  it('sends the face past capacity to the winning slot', () => {
    const input = sampleHand(COMPLETE_HAND);
    const { landings, next } = appendTilesTracked(input, ['9s']);

    expect(next.winningTile).toBe('9s');
    expect(landings.at(-1)).toEqual({
      slot: { kind: 'winning' },
      tile: '9s',
    });
  });

  it('drops rejected faces without spending a landing', () => {
    const four = sampleHand(['5s', '5s', '5s', '5s']);
    const { landings, next } = appendTilesTracked(four, ['5s', '9s']);

    expect(next.closedTiles).toEqual(['5s', '5s', '5s', '5s', '9s']);
    expect(landings).toEqual([
      { slot: { index: 4, kind: 'closed' }, tile: '9s' },
    ]);
  });

  it('lands a face at its sorted position after the hand re-sorts', () => {
    const { landings, next } = appendTilesTracked(sampleHand(['1m', '3m']), [
      '2m',
    ]);

    expect(next.closedTiles).toEqual(['1m', '2m', '3m']);
    expect(landings).toEqual([
      { slot: { index: 1, kind: 'closed' }, tile: '2m' },
    ]);
  });

  it('gives each copy of one gesture its own slot', () => {
    const { landings } = appendTilesTracked(sampleHand(['1m', '3m']), [
      '1m',
      '1m',
    ]);

    expect(landings).toEqual([
      { slot: { index: 1, kind: 'closed' }, tile: '1m' },
      { slot: { index: 2, kind: 'closed' }, tile: '1m' },
    ]);
  });

  it('follows an earlier face that moves from the winning slot into the hand', () => {
    const kan = makeMeld(
      sampleHand(['1m', '1m', '1m', '1m']),
      'ankan',
      [0, 1, 2, 3],
    );
    const waiting = appendTiles(kan, [
      '1p',
      '2p',
      '3p',
      '4p',
      '5p',
      '6p',
      '7p',
      '8p',
      '9p',
      '1s',
    ]);
    const { landings, next } = appendTilesTracked(waiting, ['9s', '2s']);

    expect(isWinningTileSet(waiting)).toBe(false);
    expect(next.winningTile).toBe('2s');
    const first = landings[0];
    expect(first?.tile).toBe('9s');
    if (first === undefined || first.slot.kind !== 'closed') {
      throw new Error('the earlier face should land in the hand');
    }
    expect(next.closedTiles[first.slot.index]).toBe('9s');
    expect(landings[1]).toEqual({
      slot: { kind: 'winning' },
      tile: '2s',
    });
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

  it('clears the picked winning tile along with concealed picks', () => {
    const input = sampleHand(COMPLETE_HAND);

    expect(removeSelectedTiles(input, [])).toBe(input);

    const winningOnly = removeSelectedTiles(input, [{ kind: 'winning' }]);
    expect(isWinningTileSet(winningOnly)).toBe(false);
    expect(winningOnly.closedTiles).toEqual(input.closedTiles);

    const mixed = removeSelectedTiles(input, [
      { index: 0, kind: 'closed' },
      { kind: 'winning' },
    ]);
    expect(isWinningTileSet(mixed)).toBe(false);
    expect(mixed.closedTiles).toHaveLength(12);
    expect(mixed.closedTiles).toEqual(input.closedTiles.slice(1));
  });
});
