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
import { appendBlockReason } from './tile-limits';
import { sortHandTiles } from './tiles';

export type LandingSlot =
  | { index: number; kind: 'closed' }
  | { kind: 'winning' };

export interface TileLanding {
  slot: LandingSlot;
  tile: Tile;
}

/**
 * Appends one tile. The fourteenth tile becomes the winning tile, so typing a
 * full hand does not need a second pick; further tiles move the previous
 * winning tile back into the concealed hand, which keeps kan hands enterable in
 * one go. The winning marker clears first, which frees its old copy for the
 * availability test.
 */
export function appendTile(input: HandState, tile: Tile): HandState {
  // The replaced winning tile moves into the concealed hand, so the full input
  // owns the copy budget.
  if (appendBlockReason(input, tile) !== undefined) {
    return input;
  }
  const replacesWinning =
    isWinningTileSet(input) &&
    input.closedTiles.length >= closedCapacity(input);
  if (input.closedTiles.length < closedCapacity(input)) {
    return {
      ...input,
      closedTiles: sortHandTiles([...input.closedTiles, tile]),
    };
  }
  const closed = replacesWinning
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

/**
 * Appends a palette gesture as one transaction and reports where every
 * accepted tile landed in the final hand, so each flight can target its tray
 * slot. Rejected faces (rule, copy limits) drop out without a landing.
 */
export function appendTilesTracked(
  input: HandState,
  tiles: readonly Tile[],
): { landings: TileLanding[]; next: HandState } {
  interface TrackedTile {
    id?: number;
    tile: Tile;
  }
  let current = input;
  let closed: TrackedTile[] = input.closedTiles.map(tile => ({ tile }));
  let winning: TrackedTile = { tile: input.winningTile };
  let hasWinning = isWinningTileSet(input);
  const accepted: { id: number; tile: Tile }[] = [];
  for (const tile of tiles) {
    const next = appendTile(current, tile);
    if (next === current) {
      continue;
    }
    const id = accepted.length;
    const full = current.closedTiles.length >= closedCapacity(current);
    const replacesWinning = full && isWinningTileSet(current);
    if (!full) {
      closed.push({ id, tile });
    } else if (replacesWinning) {
      closed.push(winning);
      winning = { id, tile };
      hasWinning = true;
    } else {
      winning = { id, tile };
      hasWinning = true;
    }
    closed = sortTracked(closed);
    accepted.push({ id, tile });
    current = next;
  }
  const landings = accepted.flatMap((entry): TileLanding[] => {
    if (hasWinning && winning.id === entry.id) {
      return [{ slot: { kind: 'winning' }, tile: entry.tile }];
    }
    const index = closed.findIndex(item => item.id === entry.id);
    return index < 0
      ? []
      : [{ slot: { index, kind: 'closed' }, tile: entry.tile }];
  });
  return { landings, next: current };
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

/** Drops the picked tiles; picking the winning tile clears its marker. */
export function removeSelectedTiles(
  input: HandState,
  refs: readonly TileRef[],
): HandState {
  const closed = refs.flatMap(ref =>
    ref.kind === 'closed' ? [ref.index] : [],
  );
  const clearsWinning = refs.some(ref => ref.kind === 'winning');
  if (closed.length === 0 && !clearsWinning) {
    return input;
  }
  const next = removeClosedTiles(input, closed);
  return clearsWinning ? { ...next, winningTileSet: false } : next;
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

/** Sorts tagged tiles with the hand order, keeping equal copies in arrival order. */
function sortTracked(tiles: readonly { id?: number; tile: Tile }[]): {
  id?: number;
  tile: Tile;
}[] {
  const queues = new Map<Tile, { id?: number; tile: Tile }[]>();
  for (const entry of tiles) {
    const queue = queues.get(entry.tile);
    if (queue === undefined) {
      queues.set(entry.tile, [entry]);
    } else {
      queue.push(entry);
    }
  }
  return sortHandTiles(tiles.map(entry => entry.tile)).map(tile => {
    const entry = queues.get(tile)?.shift();
    return entry ?? { tile };
  });
}
