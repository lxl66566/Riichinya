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
import { meldTiles } from './melds';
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
    ...(input.riichi || input.doubleRiichi ? input.uraIndicators : []),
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

export function remainingTiles(input: HandInput): number {
  return Math.max(0, concealedCapacity(input) - handTileCount(input));
}
