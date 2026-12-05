/**
 * Tile values, the palette tables and the predicates shared by the input
 * model: what a tile is, how it sorts and whether the current rule uses it.
 */
import { sortTiles } from 'riichi-score';

import { isTileAllowedIn } from '../../../core/tiles';
import type { RuleKind, Tile } from '../../../core/types';

export type Suit = 'm' | 'p' | 's';

export const SUIT_ROWS: readonly Suit[] = ['m', 'p', 's'];

export const PLAIN_FIVE: Record<Suit, Tile> = { m: '5m', p: '5p', s: '5s' };
export const RED_FIVE: Record<Suit, Tile> = { m: '0m', p: '0p', s: '0s' };

export const SUIT_TILES: Record<Suit, readonly Tile[]> = {
  m: ['1m', '2m', '3m', '4m', '5m', '6m', '7m', '8m', '9m'],
  p: ['1p', '2p', '3p', '4p', '5p', '6p', '7p', '8p', '9p'],
  s: ['1s', '2s', '3s', '4s', '5s', '6s', '7s', '8s', '9s'],
};

export const HONOR_TILES: readonly Tile[] = [
  '1z',
  '2z',
  '3z',
  '4z',
  '5z',
  '6z',
  '7z',
];

export const ALL_TILES = [
  '1m',
  '2m',
  '3m',
  '4m',
  '5m',
  '6m',
  '7m',
  '8m',
  '9m',
  '0m',
  '1p',
  '2p',
  '3p',
  '4p',
  '5p',
  '6p',
  '7p',
  '8p',
  '9p',
  '0p',
  '1s',
  '2s',
  '3s',
  '4s',
  '5s',
  '6s',
  '7s',
  '8s',
  '9s',
  '0s',
  '1z',
  '2z',
  '3z',
  '4z',
  '5z',
  '6z',
  '7z',
] as const;

/** Copy limit key: a red five shares copies with its plain five. */
export function copyKey(tile: Tile): Tile {
  return isRedFive(tile) ? plainFive(tile) : tile;
}

export function isHonorTile(tile: Tile): boolean {
  return tileSuit(tile) === 'z';
}

export function isRedFive(tile: Tile): boolean {
  return tile.startsWith('0');
}

export function isTileLegal(tile: Tile, rule: RuleKind): boolean {
  return isTileAllowedIn(rule, tile);
}

export function plainFive(tile: Tile): Tile {
  const suit = tileSuit(tile);
  return suit === 'z' ? tile : PLAIN_FIVE[suit];
}

export function redFive(tile: Tile): Tile {
  const suit = tileSuit(tile);
  return suit === 'z' ? tile : RED_FIVE[suit];
}

export function sortHandTiles(tiles: readonly Tile[]): Tile[] {
  return sortTiles(tiles);
}

export function tileNumber(tile: Tile): number {
  return Number(tile.slice(0, -1));
}

/** Display rank; red fives count as fives. */
export function tileRank(tile: Tile): number {
  const number = tileNumber(tile);
  return number === 0 ? 5 : number;
}

export function tileSuit(tile: Tile): 'z' | Suit {
  const suit = tile.at(-1);
  return suit === 'm' || suit === 'p' || suit === 's' ? suit : 'z';
}
