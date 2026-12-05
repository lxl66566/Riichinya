import type { RuleKind, Tile } from './types';

/** Tile suits: manzu, pinzu, souzu and honors. */
export type Suit = 'm' | 'p' | 's' | 'z';

/** Suit order used for sorting and display. */
const SUIT_ORDER: Record<Suit, number> = { m: 0, p: 1, s: 2, z: 3 };

/** Suits in display order. */
const SUITS: readonly Suit[] = ['m', 'p', 's', 'z'];

/** Red fives actually printed for the rule kind; sanma has no 5m. */
export const AKA_SUITS: Record<RuleKind, readonly Suit[]> = {
  sanma: ['p', 's'],
  yonma: ['m', 'p', 's'],
};

const TILE_PATTERN = /^(?:\d[mps]|[1-7]z)$/;

/** Dora carried by `tiles` for the given indicators. */
export function countDora(
  indicators: Tile[],
  tiles: Tile[],
  rule: RuleKind,
): number {
  const counts = tileCounts(tiles);
  return indicators.reduce(
    (total, indicator) =>
      total + (counts.get(nextDoraTile(indicator, rule)) ?? 0),
    0,
  );
}

/** Red fives held by the hand; suits the rule kind does not stock are ignored. */
export function countRedFives(tiles: Tile[], rule: RuleKind): number {
  const suits = AKA_SUITS[rule];
  return tiles.filter(tile => isRedFive(tile) && suits.includes(suitOf(tile)))
    .length;
}

/** Compact notation for a tile list, in display order. */
export function formatTiles(tiles: Tile[]): string {
  const sorted = sortTiles(tiles);
  return SUITS.map(suit => {
    const ranks = sorted
      .filter(tile => suitOf(tile) === suit)
      .map(tile => tile[0])
      .join('');
    return ranks === '' ? '' : `${ranks}${suit}`;
  }).join('');
}

/** A red five is printed as rank zero. */
export function isRedFive(tile: Tile): boolean {
  return tile.startsWith('0');
}

/** Runtime guard for tile strings coming from persisted state or URL input. */
export function isTile(value: string): value is Tile {
  return TILE_PATTERN.test(value);
}

/** Sanma removes 2m-8m; every other tile is shared between the rule kinds. */
export function isTileAllowedIn(rule: RuleKind, tile: Tile): boolean {
  if (rule === 'yonma' || suitOf(tile) !== 'm') return true;
  const rank = rankOf(tile);
  return rank === 1 || rank === 9;
}

/** The dora of an indicator: ranks wrap 9 to 1, winds cycle, sanma wraps 1m and 9m. */
export function nextDoraTile(indicator: Tile, rule: RuleKind): Tile {
  const suit = suitOf(indicator);
  const rank = rankOf(indicator);
  if (suit === 'z') {
    if (rank <= 4) return suitTile((rank % 4) + 1, suit);
    return suitTile(rank === 7 ? 5 : rank + 1, suit);
  }
  if (rule === 'sanma' && suit === 'm' && (rank === 1 || rank === 9)) {
    return suitTile(rank === 1 ? 9 : 1, suit);
  }
  return suitTile((rank % 9) + 1, suit);
}

/** Replace a red five with its plain five, the identity every rule is written against. */
export function normalizeTile(tile: Tile): Tile {
  return isRedFive(tile) ? plainFive(tile) : tile;
}

/** Parse compact notation such as `123m456p789s11z`; red fives are written `0`. */
export function parseTiles(notation: string): Tile[] {
  const tiles: Tile[] = [];
  let ranks = '';
  for (const character of notation) {
    if (character >= '0' && character <= '9') {
      ranks += character;
      continue;
    }
    if (!isSuit(character) || ranks === '') {
      throw new Error(`Invalid tile notation: ${notation}`);
    }
    for (const rank of ranks) {
      const tile = `${rank}${character}`;
      if (!isTile(tile)) throw new Error(`Invalid tile notation: ${notation}`);
      tiles.push(tile);
    }
    ranks = '';
  }
  if (ranks !== '') throw new Error(`Invalid tile notation: ${notation}`);
  return tiles;
}

/** Ascending copy: manzu, pinzu, souzu, honors. */
export function sortTiles(tiles: Tile[]): Tile[] {
  return tiles.toSorted(compareTiles);
}

export function suitOf(tile: Tile): Suit {
  switch (tile[1]) {
    case 'm':
    case 'p':
    case 's':
    case 'z':
      return tile[1];
    default:
      return 'z';
  }
}

/** Copies per tile type, with a red five counted as its plain five. */
export function tileCounts(tiles: Tile[]): Map<Tile, number> {
  const counts = new Map<Tile, number>();
  for (const tile of tiles) {
    const key = normalizeTile(tile);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return counts;
}

function compareTiles(left: Tile, right: Tile): number {
  const bySuit = SUIT_ORDER[suitOf(left)] - SUIT_ORDER[suitOf(right)];
  if (bySuit !== 0) return bySuit;
  const byRank = rankOf(left) - rankOf(right);
  if (byRank !== 0) return byRank;
  // A red five sits just before the plain five it stands for.
  return Number(left[0]) - Number(right[0]);
}

function isSuit(value: string): value is Suit {
  return value === 'm' || value === 'p' || value === 's' || value === 'z';
}

function plainFive(tile: Tile): Tile {
  return suitTile(5, suitOf(tile));
}

/** Rank with a red five counted as a plain five. */
function rankOf(tile: Tile): number {
  const rank = Number(tile[0]);
  return rank === 0 ? 5 : rank;
}

function suitTile(rank: number, suit: Suit): Tile {
  const tile = `${String(rank)}${suit}`;
  if (!isTile(tile)) {
    throw new Error(`Rank ${String(rank)} is not a ${suit} tile`);
  }
  return tile;
}
