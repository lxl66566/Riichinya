/**
 * Meld shapes and the mutations that build, re-caller or drop a meld.
 */
import type {
  Direction,
  HandInput,
  MeldInput,
  MeldKind,
  RuleKind,
  Tile,
} from '../../../core/types';
import type { HandState } from './hand-state';
import { kamichaOf } from './seats';
import { copyKey, sortHandTiles, tileRank, tileSuit } from './tiles';

export const MAX_KANS = 4;
export const MAX_MELDS = 4;

export const MELD_KINDS: readonly MeldKind[] = [
  'chi',
  'pon',
  'daiminkan',
  'shouminkan',
  'ankan',
];

export type MeldHint = 'limit' | 'sanma-no-chi' | 'shape';

export interface MeldOptionState {
  disabled: boolean;
  hint?: MeldHint;
}

export function canAddMeld(input: HandInput, kind: MeldKind): MeldOptionState {
  if (kind === 'chi' && input.rule === 'sanma') {
    return { disabled: true, hint: 'sanma-no-chi' };
  }
  if (input.melds.length >= MAX_MELDS) {
    return { disabled: true, hint: 'limit' };
  }
  return { disabled: false };
}

export function isCalledMeld(kind: MeldKind): boolean {
  return kind !== 'ankan';
}

export function isKanMeld(kind: MeldKind): boolean {
  return kind === 'daiminkan' || kind === 'shouminkan' || kind === 'ankan';
}

export function kanCount(melds: readonly MeldInput[]): number {
  return melds.filter(meld => isKanMeld(meld.kind)).length;
}

/** Moves the picked concealed tiles into a new meld. */
export function makeMeld(
  input: HandState,
  kind: MeldKind,
  indexes: readonly number[],
): HandState {
  const meld = meldFromTiles(input, kind, indexes);
  if (meld === undefined) {
    return input;
  }
  const pickedIndexes = new Set(indexes);
  return {
    ...input,
    closedTiles: input.closedTiles.filter(
      (_, index) => !pickedIndexes.has(index),
    ),
    melds: [...input.melds, meld],
  };
}

/**
 * Builds a meld from concealed tiles the user picked. Chi needs three
 * consecutive ranks of one suit; pon and the kan shapes need identical tiles.
 * The indexes refer to `input.closedTiles` and are ignored when the shape or
 * the meld count does not fit.
 */
export function meldFromTiles(
  input: HandInput,
  kind: MeldKind,
  indexes: readonly number[],
): MeldInput | undefined {
  if (input.melds.length >= MAX_MELDS) {
    return undefined;
  }
  const pickedIndexes = new Set(indexes);
  if (pickedIndexes.size !== meldTileCount(kind)) {
    return undefined;
  }
  const picked = [...pickedIndexes].map(index => input.closedTiles[index]);
  if (picked.some(tile => tile === undefined)) {
    return undefined;
  }
  const tiles = sortHandTiles(picked as Tile[]);
  if (!isMeldShape(kind, tiles, input.rule)) {
    return undefined;
  }
  return kind === 'ankan'
    ? { kind, tiles }
    : {
        calledIndex: 0,
        from: kamichaOf(input.seatWind, input.rule),
        kind,
        tiles,
      };
}

export function meldTileCount(kind: MeldKind): number {
  return kind === 'chi' || kind === 'pon' ? 3 : 4;
}

export function meldTiles(melds: readonly MeldInput[]): Tile[] {
  return melds.flatMap(meld => meld.tiles);
}

export function removeMeld(input: HandState, index: number): HandState {
  const meld = input.melds[index];
  if (meld === undefined) {
    return input;
  }
  return {
    ...input,
    closedTiles: sortHandTiles([...input.closedTiles, ...meld.tiles]),
    melds: input.melds.filter((_, position) => position !== index),
  };
}

export function setMeldFrom(
  input: HandState,
  index: number,
  from: Direction,
): HandState {
  const meld = input.melds[index];
  if (!meld || !isCalledMeld(meld.kind) || meld.kind === 'chi') {
    return input;
  }
  return updateMeld(input, index, { ...meld, from });
}

export function updateMeld(
  input: HandState,
  index: number,
  meld: MeldInput,
): HandState {
  return {
    ...input,
    melds: input.melds.map((current, position) =>
      position === index ? meld : current,
    ),
  };
}

/** Whether the picked tiles form the group `kind` expects. */
function isMeldShape(
  kind: MeldKind,
  tiles: readonly Tile[],
  rule: RuleKind,
): boolean {
  if (kind === 'chi') {
    const [first, second, third] = tiles;
    if (
      rule === 'sanma' ||
      first === undefined ||
      second === undefined ||
      third === undefined
    ) {
      return false;
    }
    const suit = tileSuit(first);
    if (suit === 'z' || tiles.some(tile => tileSuit(tile) !== suit)) {
      return false;
    }
    return (
      tileRank(second) === tileRank(first) + 1 &&
      tileRank(third) === tileRank(first) + 2
    );
  }
  const key = copyKey(tiles[0] ?? '1m');
  return tiles.every(tile => copyKey(tile) === key);
}
