/**
 * Pure state transitions and guards for the calculator's hand input.
 * Components only render the values produced here; `validate.ts` owns the
 * blocking/warning checks.
 *
 * The hand keeps `closedTiles` without the winning tile and marks the winning
 * tile separately. `winningTileSet` is a draft-only marker: it stays false
 * until the fourteenth tile is appended or the winning tile is picked, so the
 * UI can show the winning slot as empty instead of guessing from tile counts.
 */
import { sortTiles } from 'riichi-score';

import { seatsFor as seatsForRule } from '../../../core/rules';
import { AKA_SUITS, isTileAllowedIn } from '../../../core/tiles';
import type {
  Direction,
  HandInput,
  MeldInput,
  MeldKind,
  RuleKind,
  RuleOptions,
  Tile,
  WinMethod,
} from '../../../core/types';

export type HandState = HandInput & {
  winningTileSet?: boolean;
};

export interface MeldOptionState {
  disabled: boolean;
  hint?: string;
}

export type RiichiMode = 'double' | 'none' | 'riichi';

export type SituationOption =
  | 'chankan'
  | 'chiihou'
  | 'haitei'
  | 'houtei'
  | 'ippatsu'
  | 'riichi'
  | 'rinshan'
  | 'tenhou';

export interface SituationOptionState {
  disabled: boolean;
  hint?: string;
}

export interface SituationPatch {
  chankan?: boolean;
  chiihou?: boolean;
  from?: Direction;
  haitei?: boolean;
  honba?: number;
  houtei?: boolean;
  ippatsu?: boolean;
  kita?: number;
  riichiMode?: RiichiMode;
  riichiSticks?: number;
  rinshan?: boolean;
  roundWind?: Direction;
  seatWind?: Direction;
  tenhou?: boolean;
  winMethod?: WinMethod;
}

export type Suit = 'm' | 'p' | 's';

export interface SuitRow {
  label: string;
  suit: Suit;
}

export type TileRef = { index: number; kind: 'closed' } | { kind: 'winning' };

export const HAND_SLOTS = 14;
export const MAX_DORA_INDICATORS = 5;
export const MAX_HONBA = 10;
export const MAX_KITA = 4;
export const MAX_MELDS = 4;
export const MAX_RIICHI_STICKS = 10;

export const MELD_KINDS: readonly MeldKind[] = [
  'chi',
  'pon',
  'daiminkan',
  'shouminkan',
  'ankan',
];

export const MELD_LABELS: Record<MeldKind, string> = {
  ankan: '暗槓',
  chi: 'チー',
  daiminkan: '明槓',
  pon: 'ポン',
  shouminkan: '加槓',
};

export const SEAT_LABELS: Record<Direction, string> = {
  east: '東',
  north: '北',
  south: '南',
  west: '西',
};

export const SUIT_ROWS: readonly SuitRow[] = [
  { label: '萬', suit: 'm' },
  { label: '筒', suit: 'p' },
  { label: '索', suit: 's' },
];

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

export type IndicatorSlot = 'dora' | 'ura';

export function addMeld(input: HandState, meld: MeldInput): HandState {
  if (canAddMeld(input, meld.kind).disabled) {
    return input;
  }
  return { ...input, melds: [...input.melds, meld] };
}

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

export function appendTile(input: HandState, tile: Tile): HandState {
  const replacesWinning =
    isWinningTileSet(input) &&
    input.closedTiles.length >= closedCapacity(input);
  // Replacing the winning tile frees its old copy before the availability test.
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
  // The hand is full: the palette appends or adjusts the winning tile.
  return { ...input, winningTile: tile, winningTileSet: true };
}

export function appendTiles(
  input: HandState,
  tiles: readonly Tile[],
): HandState {
  return tiles.reduce((current, tile) => appendTile(current, tile), input);
}

/** Applies one situation change and the implications it forces. */
export function applySituationPatch(
  input: HandState,
  patch: SituationPatch,
): HandState {
  const {
    chankan,
    chiihou,
    from,
    haitei,
    honba,
    houtei,
    ippatsu,
    kita,
    riichiMode: mode,
    riichiSticks,
    rinshan,
    roundWind,
    seatWind,
    tenhou,
    winMethod,
  } = patch;
  const next: HandState = { ...input };
  if (chankan !== undefined) {
    next.chankan = chankan;
  }
  if (chiihou !== undefined) {
    next.chiihou = chiihou;
  }
  if (from !== undefined) {
    next.from = from;
  }
  if (haitei !== undefined) {
    next.haitei = haitei;
  }
  if (honba !== undefined) {
    next.honba = clamp(honba, 0, MAX_HONBA);
  }
  if (houtei !== undefined) {
    next.houtei = houtei;
  }
  if (ippatsu !== undefined) {
    next.ippatsu = ippatsu;
  }
  if (kita !== undefined) {
    next.kita = input.rule === 'sanma' ? clamp(kita, 0, MAX_KITA) : 0;
  }
  if (mode !== undefined) {
    next.doubleRiichi = mode === 'double';
    next.riichi = mode !== 'none';
  }
  if (riichiSticks !== undefined) {
    next.riichiSticks = clamp(riichiSticks, 0, MAX_RIICHI_STICKS);
  }
  if (rinshan !== undefined) {
    next.rinshan = rinshan;
  }
  if (roundWind !== undefined) {
    next.roundWind = roundWind;
  }
  if (seatWind !== undefined) {
    next.seatWind = seatWind;
  }
  if (tenhou !== undefined) {
    next.tenhou = tenhou;
  }
  if (winMethod !== undefined) {
    next.winMethod = winMethod;
  }
  return reconcile(next);
}

export function asHandState(input: HandInput): HandState {
  return { ...input, winningTileSet: isWinningTileSet(input) };
}

/**
 * Builds a meld from its base tile. Chi takes the picked tile as the lowest
 * rank; the picker only offers ranks that leave three legal tiles.
 */
export function buildMeld(
  input: HandInput,
  kind: MeldKind,
  tile: Tile,
): MeldInput | undefined {
  if (kind === 'chi' && input.rule === 'sanma') {
    return undefined;
  }
  if (!isTileLegal(tile, input.rule)) {
    return undefined;
  }
  if (input.melds.length >= MAX_MELDS) {
    return undefined;
  }
  if (handTileCount(input) > concealedCapacity(input) - 3) {
    return undefined;
  }
  if (kind === 'chi') {
    const suit = tileSuit(tile);
    const rank = tileRank(tile);
    if (suit === 'z' || rank > 7) {
      return undefined;
    }
    const middle = SUIT_TILES[suit][rank];
    const last = SUIT_TILES[suit][rank + 1];
    if (middle === undefined || last === undefined) {
      return undefined;
    }
    const tiles = [tile, middle, last];
    if (tiles.some(current => !isTileLegal(current, input.rule))) {
      return undefined;
    }
    if (!canAddTiles(input, tiles)) {
      return undefined;
    }
    return {
      calledIndex: 0,
      from: kamichaOf(input.seatWind, input.rule),
      kind,
      tiles,
    };
  }
  const count = meldTileCount(kind);
  const tiles = Array.from({ length: count }, () => tile);
  if (!canAddTiles(input, tiles)) {
    return undefined;
  }
  if (kind === 'ankan') {
    return { kind, tiles };
  }
  return {
    calledIndex: 0,
    from: kamichaOf(input.seatWind, input.rule),
    kind,
    tiles,
  };
}

export function canAddMeld(input: HandInput, kind: MeldKind): MeldOptionState {
  if (kind === 'chi' && input.rule === 'sanma') {
    return { disabled: true, hint: '三麻没有吃' };
  }
  if (input.melds.length >= MAX_MELDS) {
    return { disabled: true, hint: '副露最多 4 组' };
  }
  if (handTileCount(input) > concealedCapacity(input) - 3) {
    return { disabled: true, hint: '手牌过多，先移除手牌再副露' };
  }
  return { disabled: false };
}

/** Whether `tile` can be added once more without breaking the copy limits. */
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

export function canBuildMeld(
  input: HandInput,
  kind: MeldKind,
  tile: Tile,
): boolean {
  return buildMeld(input, kind, tile) !== undefined;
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

/** Copy limit key: a red five shares copies with its plain five. */
export function copyKey(tile: Tile): Tile {
  return isRedFive(tile) ? plainFive(tile) : tile;
}

export function countCopies(tiles: readonly Tile[], tile: Tile): number {
  const key = copyKey(tile);
  return tiles.filter(current => copyKey(current) === key).length;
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

/** Seats that can be the discarder for a ron, labelled from the winner's view. */
export function discarderSeats(seat: Direction, rule: RuleKind): Direction[] {
  const seats = seatsFor(rule);
  const index = seats.indexOf(seat);
  const offsets = rule === 'sanma' ? [1, -1] : [1, 2, -1];
  return offsets.map(
    offset => seats[(index + offset + seats.length) % seats.length] ?? seat,
  );
}

export function handTileCount(input: HandInput): number {
  return input.closedTiles.length + (isWinningTileSet(input) ? 1 : 0);
}

export function indicatorSlotTiles(
  input: HandInput,
  slot: IndicatorSlot,
): readonly Tile[] {
  return slot === 'dora' ? input.doraIndicators : input.uraIndicators;
}

/** All tiles physically controlled by the player, dora indicators included. */
export function inputTiles(input: HandInput): Tile[] {
  return [
    ...input.closedTiles,
    ...(isWinningTileSet(input) ? [input.winningTile] : []),
    ...meldTiles(input.melds),
    ...input.doraIndicators,
    ...input.uraIndicators,
  ];
}

export function isCalledMeld(kind: MeldKind): boolean {
  return kind !== 'ankan';
}

export function isHandComplete(input: HandInput): boolean {
  return handTileCount(input) === concealedCapacity(input);
}

export function isHonorTile(tile: Tile): boolean {
  return tileSuit(tile) === 'z';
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

export function isRedFive(tile: Tile): boolean {
  return tile.startsWith('0');
}

export function isTileLegal(tile: Tile, rule: RuleKind): boolean {
  return isTileAllowedIn(rule, tile);
}

/** True when the winning tile was appended or picked; fresh hands have none. */
export function isWinningTileSet(input: HandInput): boolean {
  if ('winningTileSet' in input) {
    const flag: unknown = input.winningTileSet;
    return flag === true;
  }
  return input.closedTiles.length >= closedCapacity(input);
}

/** The seat that discarded before `seat`; chi may only come from it. */
export function kamichaOf(seat: Direction, rule: RuleKind): Direction {
  const seats = seatsFor(rule);
  const index = seats.indexOf(seat);
  return seats[(index - 1 + seats.length) % seats.length] ?? seat;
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

export function meldTileCount(kind: MeldKind): number {
  return kind === 'chi' || kind === 'pon' ? 3 : 4;
}

export function meldTiles(melds: readonly MeldInput[]): Tile[] {
  return melds.flatMap(meld => meld.tiles);
}

export function plainFive(tile: Tile): Tile {
  const suit = tileSuit(tile);
  return suit === 'z' ? tile : PLAIN_FIVE[suit];
}

/** Resolves the consistency rules that every situation change must satisfy. */
export function reconcile(input: HandState): HandState {
  const next: HandState = { ...input };
  const seats = seatsFor(next.rule);
  if (!seats.includes(next.seatWind)) {
    next.seatWind = 'east';
  }
  if (!seats.includes(next.roundWind)) {
    next.roundWind = 'east';
  }
  if (next.tenhou) {
    next.chiihou = false;
  }
  if (next.tenhou || next.chiihou) {
    next.honba = 0;
  }
  if (next.rinshan) {
    next.chankan = false;
    next.haitei = false;
    next.houtei = false;
  }
  if (next.haitei) {
    next.houtei = false;
  }
  if (next.doubleRiichi) {
    next.riichi = true;
  }
  next.honba = clamp(next.honba, 0, MAX_HONBA);
  next.riichiSticks = clamp(next.riichiSticks, 0, MAX_RIICHI_STICKS);
  next.kita = next.rule === 'sanma' ? clamp(next.kita, 0, MAX_KITA) : 0;
  const forcedTsumo =
    next.tenhou || next.chiihou || next.rinshan || next.haitei;
  const forcedRon = next.houtei || next.chankan;
  if (forcedTsumo) {
    next.winMethod = 'tsumo';
  } else if (forcedRon) {
    next.winMethod = 'ron';
  }
  if (next.winMethod === 'tsumo') {
    delete next.from;
  } else {
    next.from =
      next.from !== undefined &&
      seats.includes(next.from) &&
      next.from !== next.seatWind
        ? next.from
        : kamichaOf(next.seatWind, next.rule);
  }
  return next;
}

export function redFive(tile: Tile): Tile {
  const suit = tileSuit(tile);
  return suit === 'z' ? tile : RED_FIVE[suit];
}

export function remainingTiles(input: HandInput): number {
  return Math.max(0, concealedCapacity(input) - handTileCount(input));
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

export function removeLastTile(input: HandState): HandState {
  if (isWinningTileSet(input)) {
    return { ...input, winningTileSet: false };
  }
  const last = input.closedTiles.length - 1;
  return last < 0 ? input : removeTile(input, { index: last, kind: 'closed' });
}

export function removeMeld(input: HandState, index: number): HandState {
  return {
    ...input,
    melds: input.melds.filter((_, position) => position !== index),
  };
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

/** Replaces the base tile of an existing meld, keeping its caller. */
export function replaceMeldTile(
  input: HandState,
  index: number,
  tile: Tile,
): HandState {
  const meld = input.melds[index];
  if (!meld) {
    return input;
  }
  const rebuilt = buildMeld(removeMeld(input, index), meld.kind, tile);
  if (!rebuilt) {
    return input;
  }
  return updateMeld(input, index, {
    ...rebuilt,
    calledIndex: rebuilt.kind === 'ankan' ? undefined : meld.calledIndex,
    from: rebuilt.kind === 'ankan' ? undefined : (meld.from ?? rebuilt.from),
  });
}

export function riichiMode(input: HandInput): RiichiMode {
  if (input.doubleRiichi) {
    return 'double';
  }
  return input.riichi ? 'riichi' : 'none';
}

export function seatRelationLabel(
  seat: Direction,
  from: Direction,
  rule: RuleKind,
): string {
  const seats = seatsFor(rule);
  const offset =
    (seats.indexOf(from) - seats.indexOf(seat) + seats.length) % seats.length;
  if (offset === 1) {
    return '下家';
  }
  if (offset === 2) {
    return '対面';
  }
  return offset === seats.length - 1 ? '上家' : '自摸';
}

/** Seats in turn order for the rule. */
export function seatsFor(rule: RuleKind): readonly Direction[] {
  return seatsForRule(rule);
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

/** Disabled state and reason per situation toggle. */
export function situationOptionStates(
  input: HandInput,
): Record<SituationOption, SituationOptionState> {
  const isDealer = input.seatWind === 'east';
  const tenhou = input.tenhou || input.chiihou;
  return {
    chankan: {
      disabled: input.rinshan || input.haitei || tenhou,
      hint: input.rinshan ? '嶺上開花と槍槓は同時に成立しません' : undefined,
    },
    chiihou: {
      disabled: isDealer,
      hint: isDealer ? '地和仅闲家' : undefined,
    },
    haitei: {
      disabled: input.houtei || input.chankan || input.rinshan || tenhou,
      hint: input.houtei ? '河底撈魚と海底摸月は同時に成立しません' : undefined,
    },
    houtei: {
      disabled: input.haitei || input.rinshan || tenhou,
      hint: input.haitei ? '海底摸月と河底撈魚は同時に成立しません' : undefined,
    },
    ippatsu: {
      disabled: tenhou,
      hint: tenhou ? '天和/地和に一発はありません' : undefined,
    },
    riichi: {
      disabled: tenhou,
      hint: tenhou ? '天和/地和に立直はありません' : undefined,
    },
    rinshan: {
      disabled: input.chankan || input.houtei || tenhou,
      hint: input.chankan ? '槍槓と嶺上開花は同時に成立しません' : undefined,
    },
    tenhou: {
      disabled: !isDealer,
      hint: isDealer ? undefined : '天和仅庄家',
    },
  };
}

export function sortHandTiles(tiles: readonly Tile[]): Tile[] {
  return sortTiles(tiles);
}

/** Drops everything that may be illegal under `rule`, keeping situation flags. */
export function switchRule(input: HandState, rule: RuleKind): HandState {
  const seats = seatsFor(rule);
  return reconcile({
    ...clearHandInput(input),
    kita: rule === 'sanma' ? Math.min(input.kita, MAX_KITA) : 0,
    roundWind: seats.includes(input.roundWind) ? input.roundWind : 'east',
    rule,
    seatWind: seats.includes(input.seatWind) ? input.seatWind : 'east',
    winningTileSet: false,
  });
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

function canAddTiles(input: HandInput, tiles: readonly Tile[]): boolean {
  const remaining = inputTiles(input);
  for (const tile of tiles) {
    if (countCopies(remaining, tile) >= 4) {
      return false;
    }
    if (
      isRedFive(tile) &&
      (!akaTiles(input.rule).includes(tile) ||
        countRedOfSuit(remaining, suitOf(tile)) >= 1)
    ) {
      return false;
    }
    remaining.push(tile);
  }
  return true;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function countRedOfSuit(tiles: readonly Tile[], suit: Suit): number {
  return tiles.filter(
    current => isRedFive(current) && tileSuit(current) === suit,
  ).length;
}

function suitOf(tile: Tile): Suit {
  const suit = tileSuit(tile);
  return suit === 'z' ? 'm' : suit;
}
