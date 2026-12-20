/**
 * Restores the red-five appearance on the result hand shape. Scoring keeps the
 * normalised plain fives; only the rendered groups, pair and tile list carry
 * the red faces the input holds.
 */
import type { StandardGroup, StandardPair } from 'riichi-score';

import { isRedFive, normalizeTile, suitOf } from '../../../core/tiles';
import type { HandInput, ScoreInterpretation, Tile } from '../../../core/types';
import { isWinningTileSet } from '../input/hand-state';

type RedSuit = 'm' | 'p' | 's';

const RED_FIVES: Record<'5m' | '5p' | '5s', Tile> = {
  '5m': '0m',
  '5p': '0p',
  '5s': '0s',
};

/** Suits whose red five the input hand holds, melds and winning tile included. */
export function handRedFiveSuits(hand: HandInput): Set<RedSuit> {
  const suits = new Set<RedSuit>();
  const tiles: Tile[] = [
    ...hand.closedTiles,
    ...(isWinningTileSet(hand) ? [hand.winningTile] : []),
    ...hand.melds.flatMap(meld => meld.tiles),
  ];
  for (const tile of tiles) {
    if (!isRedFive(tile)) {
      continue;
    }
    const suit = redSuitOf(tile);
    if (suit !== undefined) {
      suits.add(suit);
    }
  }
  return suits;
}

export function withDisplayRedFives(
  hand: HandInput,
  interpretation: ScoreInterpretation,
): ScoreInterpretation {
  const remaining = handRedFiveSuits(hand);
  if (remaining.size === 0) {
    return interpretation;
  }
  const winning = normalizeTile(hand.winningTile);
  const winningIndexIn = (tiles: readonly Tile[]): number =>
    tiles.findIndex(tile => normalizeTile(tile) === winning);

  const groups = interpretation.groups?.map(group => ({
    ...group,
    tiles: [...group.tiles],
  }));
  const pair =
    interpretation.pair === undefined
      ? undefined
      : { ...interpretation.pair, tiles: [...interpretation.pair.tiles] };
  const tiles =
    interpretation.tiles === undefined ? undefined : [...interpretation.tiles];

  // The highlighted wait keeps the red five when the input won on it.
  if (isRedFive(hand.winningTile)) {
    const suit = redSuitOf(hand.winningTile);
    if (suit !== undefined && remaining.has(suit)) {
      const target = winningTarget(groups, pair, tiles, winningIndexIn);
      const tile =
        target === undefined ? undefined : target.tiles[target.index];
      if (target !== undefined && tile !== undefined) {
        target.tiles[target.index] = redFive(tile);
        remaining.delete(suit);
      }
    }
  }

  placeRemaining(
    [
      ...(groups ?? []).map(group => group.tiles),
      ...(pair === undefined ? [] : [pair.tiles]),
      ...(tiles === undefined ? [] : [tiles]),
    ],
    remaining,
  );

  return {
    ...interpretation,
    ...(groups === undefined ? {} : { groups }),
    ...(pair === undefined ? {} : { pair }),
    ...(tiles === undefined ? {} : { tiles }),
  };
}

function isPlainFive(tile: Tile): tile is '5m' | '5p' | '5s' {
  return tile === '5m' || tile === '5p' || tile === '5s';
}

function placeRemaining(sections: Tile[][], remaining: Set<RedSuit>): void {
  if (remaining.size === 0) {
    return;
  }
  for (const section of sections) {
    for (const [index, tile] of section.entries()) {
      if (!isPlainFive(tile)) {
        continue;
      }
      const suit = redSuitOf(tile);
      if (suit === undefined || !remaining.has(suit)) {
        continue;
      }
      section[index] = redFive(tile);
      remaining.delete(suit);
      if (remaining.size === 0) {
        return;
      }
    }
  }
}

function redFive(tile: Tile): Tile {
  return isPlainFive(tile) ? RED_FIVES[tile] : tile;
}

function redSuitOf(tile: Tile): RedSuit | undefined {
  const suit = suitOf(tile);
  return suit === 'z' ? undefined : suit;
}

/** Final-wait tile list plus the index the hand shape highlights. */
function winningTarget(
  groups: StandardGroup[] | undefined,
  pair: StandardPair | undefined,
  tiles: Tile[] | undefined,
  winningIndexIn: (tiles: readonly Tile[]) => number,
): undefined | { index: number; tiles: Tile[] } {
  if (groups !== undefined) {
    for (const group of groups) {
      if (!group.isFinalWait) {
        continue;
      }
      const index = winningIndexIn(group.tiles);
      if (index >= 0) {
        return { index, tiles: group.tiles };
      }
    }
    if (pair?.isFinalWait === true) {
      const index = winningIndexIn(pair.tiles);
      if (index >= 0) {
        return { index, tiles: pair.tiles };
      }
    }
    return undefined;
  }
  if (pair?.isFinalWait === true) {
    const index = winningIndexIn(pair.tiles);
    if (index >= 0) {
      return { index, tiles: pair.tiles };
    }
  }
  if (tiles !== undefined) {
    const index = winningIndexIn(tiles);
    if (index >= 0) {
      return { index, tiles };
    }
  }
  return undefined;
}
