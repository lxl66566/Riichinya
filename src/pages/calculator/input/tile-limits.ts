/**
 * Physical tile limits: how many copies of a tile may exist, and the dora/ura
 * indicator slots that share the same copy budget.
 */
import type { HandInput, Tile } from '../../../core/types';
import {
  type HandState,
  handPhysicalTileCount,
  inputTiles,
  maxHandTiles,
} from './hand-state';
import { akaTiles, countRedOfSuit } from './red-fives';
import { copyKey, isRedFive, isTileLegal, tileSuit } from './tiles';

export type IndicatorSlot = 'dora' | 'ura';

export const MAX_DORA_INDICATORS = 5;

/** Why a face cannot be added or picked, shared by the palette and mutations. */
export type TileBlockReason =
  | 'copy-limit'
  | 'hand-limit'
  | 'red-five'
  | 'rule'
  | 'slot';

/** Reason a tile cannot enter the hand, checked in the same order as appendTile. */
export function appendBlockReason(
  input: HandInput,
  tile: Tile,
): TileBlockReason | undefined {
  const copyReason = tileCopyReason(input, tile);
  if (copyReason !== undefined) {
    return copyReason;
  }
  return handPhysicalTileCount(input) >= maxHandTiles(input)
    ? 'hand-limit'
    : undefined;
}

/** Writes `tiles` from `index` on, filling the next free slot after a rejected face. */
export function appendIndicators(
  input: HandState,
  slot: IndicatorSlot,
  index: number,
  tiles: readonly Tile[],
): { accepted: number; next: HandState } {
  let current = input;
  let accepted = 0;
  for (const tile of tiles) {
    const next = setIndicator(current, slot, index + accepted, tile);
    if (next === current) {
      continue;
    }
    current = next;
    accepted += 1;
  }
  return { accepted, next: current };
}

/**
 * Whether `tile` can be added once more without breaking the copy limits. Ura
 * indicators hold physical copies whether or not riichi is declared.
 */
export function canAddTile(
  input: HandInput,
  tile: Tile,
  extra: readonly Tile[] = [],
): boolean {
  const tiles = [...inputTiles(input), ...extra];
  if (countCopies(tiles, tile) >= 4) {
    return false;
  }
  if (!isRedFive(tile)) {
    return true;
  }
  const suit = tileSuit(tile);
  return (
    suit !== 'z' &&
    akaTiles(input.rule).includes(tile) &&
    countRedOfSuit(tiles, suit) === 0
  );
}

export function canSetIndicator(
  input: HandInput,
  slot: IndicatorSlot,
  index: number,
  tile: Tile,
): boolean {
  return indicatorBlockReason(input, slot, index, tile) === undefined;
}

export function countCopies(tiles: readonly Tile[], tile: Tile): number {
  const key = copyKey(tile);
  return tiles.filter(current => copyKey(current) === key).length;
}

/** Reason a tile cannot fill the indicator slot at `index`. */
export function indicatorBlockReason(
  input: HandInput,
  slot: IndicatorSlot,
  index: number,
  tile: Tile,
): TileBlockReason | undefined {
  const current = indicatorSlotTiles(input, slot);
  if (index > current.length || index >= MAX_DORA_INDICATORS) {
    return 'slot';
  }
  const without = current.filter((_, position) => position !== index);
  return tileCopyReason(
    {
      ...input,
      doraIndicators: slot === 'dora' ? without : input.doraIndicators,
      uraIndicators: slot === 'ura' ? without : input.uraIndicators,
    },
    tile,
  );
}

export function indicatorSlotTiles(
  input: HandInput,
  slot: IndicatorSlot,
): readonly Tile[] {
  return slot === 'dora' ? input.doraIndicators : input.uraIndicators;
}

export function removeIndicator(
  input: HandState,
  slot: IndicatorSlot,
  index: number,
): HandState {
  const next = indicatorSlotTiles(input, slot).filter(
    (_, position) => position !== index,
  );
  return slot === 'dora'
    ? { ...input, doraIndicators: next }
    : { ...input, uraIndicators: next };
}

export function setIndicator(
  input: HandState,
  slot: IndicatorSlot,
  index: number,
  tile: Tile,
): HandState {
  if (!canSetIndicator(input, slot, index, tile)) {
    return input;
  }
  const current = indicatorSlotTiles(input, slot);
  const next =
    index >= current.length
      ? [...current, tile]
      : current.map((entry, position) => (position === index ? tile : entry));
  return slot === 'dora'
    ? { ...input, doraIndicators: next }
    : { ...input, uraIndicators: next };
}

/** Copy and red-five limits of `tile` against the tiles the input already holds. */
function tileCopyReason(
  input: HandInput,
  tile: Tile,
): TileBlockReason | undefined {
  if (!isTileLegal(tile, input.rule)) {
    return 'rule';
  }
  const tiles = inputTiles(input);
  if (countCopies(tiles, tile) >= 4) {
    return 'copy-limit';
  }
  if (!isRedFive(tile)) {
    return undefined;
  }
  const suit = tileSuit(tile);
  if (suit === 'z' || !akaTiles(input.rule).includes(tile)) {
    return 'rule';
  }
  return countRedOfSuit(tiles, suit) === 0 ? undefined : 'red-five';
}
