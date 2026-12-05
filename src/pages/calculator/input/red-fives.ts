/**
 * Red five (赤ドラ) handling: which red fives the rule prints, how many the
 * hand holds and the swaps that flip a five in place.
 */
import { AKA_SUITS } from '../../../core/tiles';
import type { HandInput, RuleKind, Tile } from '../../../core/types';
import {
  type HandState,
  type TileRef,
  inputTiles,
  isWinningTileSet,
} from './hand-state';
import { meldTiles } from './melds';
import {
  RED_FIVE,
  type Suit,
  isHonorTile,
  isRedFive,
  plainFive,
  redFive,
  tileRank,
  tileSuit,
} from './tiles';

/** Red fives held in the hand and melds; dora indicators stay in the wall. */
export function akaDoraCount(input: HandInput): number {
  return [
    ...input.closedTiles,
    ...(isWinningTileSet(input) ? [input.winningTile] : []),
    ...meldTiles(input.melds),
  ].filter(isRedFive).length;
}

/** One red five exists per suit in the 雀魂 preset. */
export function akaTiles(rule: RuleKind): readonly Tile[] {
  return AKA_SUITS[rule].flatMap(suit =>
    suit === 'm' || suit === 'p' || suit === 's' ? [RED_FIVE[suit]] : [],
  );
}

export function canToggleRedFive(input: HandInput, ref: TileRef): boolean {
  const tile =
    ref.kind === 'winning' ? input.winningTile : input.closedTiles[ref.index];
  if (tile === undefined || tileRank(tile) !== 5 || isHonorTile(tile)) {
    return false;
  }
  if (isRedFive(tile)) {
    return true;
  }
  const suit = tileSuit(tile);
  if (suit === 'z' || !akaTiles(input.rule).includes(RED_FIVE[suit])) {
    return false;
  }
  return countRedOfSuit(inputTiles(input), suit) === 0;
}

/** Whether the selection holds a five that the red-five toggle would change. */
export function canToggleRedSelection(
  input: HandState,
  indexes: readonly number[],
): boolean {
  return indexes.some(index =>
    canToggleRedFive(input, { index, kind: 'closed' }),
  );
}

export function countRedOfSuit(tiles: readonly Tile[], suit: Suit): number {
  return tiles.filter(
    current => isRedFive(current) && tileSuit(current) === suit,
  ).length;
}

/** Swaps a five between plain and red in place. */
export function toggleRedFive(input: HandState, ref: TileRef): HandState {
  if (!canToggleRedFive(input, ref)) {
    return input;
  }
  if (ref.kind === 'winning') {
    return {
      ...input,
      winningTile: isRedFive(input.winningTile)
        ? plainFive(input.winningTile)
        : redFive(input.winningTile),
    };
  }
  return {
    ...input,
    closedTiles: input.closedTiles.map((tile, index) =>
      index === ref.index
        ? isRedFive(tile)
          ? plainFive(tile)
          : redFive(tile)
        : tile,
    ),
  };
}

/**
 * Flips the picked fives: an all-plain selection turns red where a red five is
 * still available, a selection holding a red five returns to plain fives.
 */
export function toggleRedSelection(
  input: HandState,
  indexes: readonly number[],
): HandState {
  const tiles = indexes.flatMap(index => input.closedTiles[index] ?? []);
  if (tiles.length === 0) {
    return input;
  }
  const target = !tiles.some(isRedFive);
  return indexes.reduce<HandState>((current, index) => {
    const tile = current.closedTiles[index];
    if (tile === undefined || isRedFive(tile) === target) {
      return current;
    }
    return canToggleRedFive(current, { index, kind: 'closed' })
      ? toggleRedFive(current, { index, kind: 'closed' })
      : current;
  }, input);
}
