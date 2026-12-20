/**
 * The shape of the calculator's hand input and the counts derived from it.
 * Components only render the values produced here.
 *
 * The hand keeps `closedTiles` without the winning tile and marks the winning
 * tile separately. `winningTileSet` stays false until the fourteenth tile is
 * appended or the winning tile is picked, so both the UI and the scoring
 * validation count the hand without its default placeholder tile.
 */
import type {
  HandInput,
  RuleKind,
  RuleOptions,
  Tile,
} from '../../../core/types';
import { MAX_KANS, kanCount, meldTiles } from './melds';
import { kamichaOf } from './seats';

export type HandState = HandInput & {
  winningTileSet?: boolean;
};

export type TileRef = { index: number; kind: 'closed' } | { kind: 'winning' };

export const HAND_SLOTS = 14;

export function asHandState(input: HandInput): HandState {
  return { ...input, winningTileSet: isWinningTileSet(input) };
}

export function clearHandInput(input: HandState): HandState {
  return {
    ...input,
    closedTiles: [],
    doraIndicators: [],
    melds: [],
    uraIndicators: [],
    winningTileSet: false,
  };
}

export function closedCapacity(input: HandInput): number {
  return concealedCapacity(input) - 1;
}

export function concealedCapacity(input: HandInput): number {
  return HAND_SLOTS - 3 * input.melds.length;
}

export function createHandState(rule: RuleKind, rules: RuleOptions): HandState {
  return {
    chankan: false,
    chiihou: false,
    closedTiles: [],
    doraIndicators: [],
    doubleRiichi: false,
    from: kamichaOf('east', rule),
    haitei: false,
    honba: 0,
    houtei: false,
    ippatsu: false,
    kita: 0,
    melds: [],
    riichi: false,
    riichiSticks: 0,
    rinshan: false,
    roundWind: 'east',
    rule,
    rules,
    seatWind: 'east',
    tenhou: false,
    uraIndicators: [],
    winMethod: 'ron',
    winningTile: '1m',
    winningTileSet: false,
  };
}

/** Tiles the hand physically holds: concealed tiles, the winning tile and melds. */
export function handPhysicalTileCount(input: HandInput): number {
  return handTileCount(input) + meldTiles(input.melds).length;
}

export function handTileCount(input: HandInput): number {
  return input.closedTiles.length + (isWinningTileSet(input) ? 1 : 0);
}

/** All tiles physically controlled by the player, indicators and kita included. */
export function inputTiles(input: HandInput): Tile[] {
  const kitaCount =
    input.rule === 'sanma'
      ? Math.max(0, Math.min(4, Math.trunc(input.kita)))
      : 0;
  return [
    ...input.closedTiles,
    ...(isWinningTileSet(input) ? [input.winningTile] : []),
    ...meldTiles(input.melds),
    ...input.doraIndicators,
    // Ura indicators occupy physical tiles even before riichi is declared;
    // only scoring and the riichi warning filter them by the declaration.
    ...input.uraIndicators,
    ...Array.from<Tile>({ length: kitaCount }).fill('4z'),
  ];
}

export function isHandComplete(input: HandInput): boolean {
  return handTileCount(input) === concealedCapacity(input);
}

export function isInputEmpty(input: HandInput): boolean {
  return (
    input.closedTiles.length === 0 &&
    !isWinningTileSet(input) &&
    input.melds.length === 0 &&
    input.doraIndicators.length === 0 &&
    input.uraIndicators.length === 0
  );
}

/** True when the winning tile was appended or picked; fresh hands have none. */
export function isWinningTileSet(input: HandInput): boolean {
  if ('winningTileSet' in input) {
    const flag: unknown = input.winningTileSet;
    return flag === true;
  }
  return input.closedTiles.length >= closedCapacity(input);
}

/**
 * Physical ceiling for the hand: the 14 hand slots, one extra tile per declared
 * kan and one pending kan tile entered before the kan is declared.
 */
export function maxHandTiles(input: HandInput): number {
  return HAND_SLOTS + Math.min(kanCount(input.melds), MAX_KANS) + 1;
}

export function remainingTiles(input: HandInput): number {
  return Math.max(0, concealedCapacity(input) - handTileCount(input));
}
