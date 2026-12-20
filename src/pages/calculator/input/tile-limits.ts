/**
 * Physical tile limits: how many copies of a tile may exist, and the dora/ura
 * indicator slots that share the same copy budget.
 */
import type { HandInput, Tile } from '../../../core/types';
import { type HandState, inputTiles } from './hand-state';
import { akaTiles, countRedOfSuit } from './red-fives';
import { copyKey, isRedFive, isTileLegal, tileSuit } from './tiles';

export type IndicatorSlot = 'dora' | 'ura';

export const MAX_DORA_INDICATORS = 5;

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
  const current = indicatorSlotTiles(input, slot);
  if (index > current.length || index >= MAX_DORA_INDICATORS) {
    return false;
  }
  if (!isTileLegal(tile, input.rule)) {
    return false;
  }
  const without = indicatorSlotTiles(input, slot).filter(
    (_, position) => position !== index,
  );
  return canAddTile(
    {
      ...input,
      doraIndicators: slot === 'dora' ? without : input.doraIndicators,
      uraIndicators: slot === 'ura' ? without : input.uraIndicators,
    },
    tile,
  );
}

export function countCopies(tiles: readonly Tile[], tile: Tile): number {
  const key = copyKey(tile);
  return tiles.filter(current => copyKey(current) === key).length;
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
