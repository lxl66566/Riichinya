/**
 * Mutations of the tile tray: appending, dropping and moving the winning
 * marker. Every helper is pure and returns the input unchanged when the move
 * would break a rule.
 */
import type { Tile } from '../../../core/types';
import {
  type HandState,
  type TileRef,
  closedCapacity,
  isWinningTileSet,
} from './hand-state';
import { canAddTile } from './tile-limits';
import { isTileLegal, sortHandTiles } from './tiles';

/**
 * Appends one tile. The fourteenth tile becomes the winning tile, so typing a
 * full hand does not need a second pick; further tiles move the previous
 * winning tile back into the concealed hand, which keeps kan hands enterable in
 * one go. The winning marker clears first, which frees its old copy for the
 * availability test.
 */
export function appendTile(input: HandState, tile: Tile): HandState {
  const replacesWinning =
    isWinningTileSet(input) &&
    input.closedTiles.length >= closedCapacity(input);
  const base: HandState = replacesWinning
    ? { ...input, winningTileSet: false }
    : input;
  if (!isTileLegal(tile, input.rule) || !canAddTile(base, tile)) {
    return input;
  }
  if (input.closedTiles.length < closedCapacity(input)) {
    return {
      ...input,
      closedTiles: sortHandTiles([...input.closedTiles, tile]),
    };
  }
  const closed = isWinningTileSet(input)
    ? sortHandTiles([...input.closedTiles, input.winningTile])
    : input.closedTiles;
  return {
    ...input,
    closedTiles: closed,
    winningTile: tile,
    winningTileSet: true,
  };
}

export function appendTiles(
  input: HandState,
  tiles: readonly Tile[],
): HandState {
  return tiles.reduce((current, tile) => appendTile(current, tile), input);
}

/** Moves a concealed tile into the winning slot; the marker never duplicates. */
export function markWinningTile(input: HandState, index: number): HandState {
  const tile = input.closedTiles[index];
  if (tile === undefined) {
    return input;
  }
  const closed = input.closedTiles.filter((_, current) => current !== index);
  if (isWinningTileSet(input)) {
    closed.push(input.winningTile);
  }
  return {
    ...input,
    closedTiles: sortHandTiles(closed),
    winningTile: tile,
    winningTileSet: true,
  };
}

/** Drops the picked concealed tiles, e.g. after the selection was cleared. */
export function removeClosedTiles(
  input: HandState,
  indexes: readonly number[],
): HandState {
  const picked = new Set(indexes);
  return {
    ...input,
    closedTiles: input.closedTiles.filter((_, index) => !picked.has(index)),
  };
}

export function removeLastTile(input: HandState): HandState {
  if (isWinningTileSet(input)) {
    return { ...input, winningTileSet: false };
  }
  const last = input.closedTiles.length - 1;
  return last < 0 ? input : removeTile(input, { index: last, kind: 'closed' });
}

export function removeTile(input: HandState, ref: TileRef): HandState {
  if (ref.kind === 'winning') {
    return { ...input, winningTileSet: false };
  }
  return {
    ...input,
    closedTiles: input.closedTiles.filter((_, index) => index !== ref.index),
  };
}
