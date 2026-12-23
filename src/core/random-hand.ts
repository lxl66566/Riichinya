/**
 * Random legal winning hands for end-to-end and manual testing. Every hand is a
 * closed 14-tile win filtered through `scoreHand`, so it is enterable as-is and
 * carries the expected score next to the input.
 */
import { applyPayment } from './payments';
import { SOUL_RULES, seatsFor } from './rules';
import { scoreHand } from './scoring';
import {
  AKA_SUITS,
  formatTiles,
  isTileAllowedIn,
  normalizeTile,
  sortTiles,
  tileCounts,
} from './tiles';
import type {
  DoraCount,
  HandInput,
  LimitId,
  Payment,
  RuleKind,
  ScoreInterpretation,
  SeatDeltas,
  Tile,
  WinMethod,
  YakuHit,
} from './types';

/** Rule kinds the generator may pick when none is forced. */
const RULES: readonly RuleKind[] = ['yonma', 'sanma'];

/** Plain tiles in display order; red fives are applied after shape building. */
const PLAIN_TILES: readonly Tile[] = [
  '1m',
  '2m',
  '3m',
  '4m',
  '5m',
  '6m',
  '7m',
  '8m',
  '9m',
  '1p',
  '2p',
  '3p',
  '4p',
  '5p',
  '6p',
  '7p',
  '8p',
  '9p',
  '1s',
  '2s',
  '3s',
  '4s',
  '5s',
  '6s',
  '7s',
  '8s',
  '9s',
  '1z',
  '2z',
  '3z',
  '4z',
  '5z',
  '6z',
  '7z',
];

const ORPHANS: readonly Tile[] = [
  '1m',
  '9m',
  '1p',
  '9p',
  '1s',
  '9s',
  '1z',
  '2z',
  '3z',
  '4z',
  '5z',
  '6z',
  '7z',
];

const RED_FIVE: Record<'m' | 'p' | 's', Tile> = {
  m: '0m',
  p: '0p',
  s: '0s',
};

const MAX_COPIES = 4;
const MAX_ATTEMPTS = 500;
const HONBA_CHOICES: readonly number[] = [0, 0, 0, 0, 1, 1, 2, 2, 3];

/** An expected interpretation summary; the alternative list shows the rest. */
export interface ExpectedScore {
  alternatives: {
    fu: number;
    han: number;
    limit?: LimitId;
    receipt: number;
    yaku: YakuHit[];
  }[];
  dora: DoraCount;
  fu: number;
  han: number;
  limit?: LimitId;
  payment: Payment;
  seatDeltas: SeatDeltas;
  yaku: YakuHit[];
}

/** A generated hand, its input and the score the UI must reproduce. */
export interface GeneratedHand {
  expected: ExpectedScore;
  input: HandInput;
  notation: string;
  rule: RuleKind;
  seed: number;
}

export interface RandomHandOptions {
  rule?: RuleKind;
}

type Random = () => number;

/** Carries a copy-limit miss back to the shape retry loop. */
class RetryShape extends Error {}

/**
 * Generates one winning hand. The same seed and options always produce the
 * same hand, so a tester can report a seed that reproduced a bug.
 */
export function generateRandomHand(
  seed: number,
  options: RandomHandOptions = {},
): GeneratedHand {
  const random = mulberry32(seed);
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
    const rule = options.rule ?? pick(random, RULES);
    const input = buildCandidate(random, rule);
    if (input === undefined) {
      continue;
    }
    const result = scoreHand(input);
    const best = result.best;
    if (!result.valid || best === undefined) {
      continue;
    }
    return {
      expected: expectedScore(input, best, result.interpretations),
      input,
      notation: handNotation(input),
      rule,
      seed,
    };
  }
  throw new Error(`No valid hand generated for seed ${String(seed)}`);
}

/** Compact input notation in entry order: closed tiles then the winning tile. */
export function handNotation(input: HandInput): string {
  const closed = formatTiles(input.closedTiles);
  return input.winningTileSet === false
    ? closed
    : `${closed}${String(input.winningTile[0])}${String(input.winningTile[1])}`;
}

function allowedPlainTiles(rule: RuleKind): Tile[] {
  return PLAIN_TILES.filter(tile => isTileAllowedIn(rule, tile));
}

/** All runs of three the rule allows. */
function allowedRuns(rule: RuleKind): Tile[][] {
  const runs: Tile[][] = [];
  for (const suit of ['m', 'p', 's'] as const) {
    for (let start = 1; start <= 7; start += 1) {
      const run = [0, 1, 2].map(
        offset => `${String(start + offset)}${suit}` as Tile,
      );
      if (run.every(tile => isTileAllowedIn(rule, tile))) {
        runs.push(run);
      }
    }
  }
  return runs;
}

/** Relabels a plain five as its red copy, at most once per allowed suit. */
function applyRedFives(random: Random, rule: RuleKind, tiles: Tile[]): Tile[] {
  const next = [...tiles];
  for (const suit of AKA_SUITS[rule]) {
    if (suit === 'z' || random() >= 0.3) {
      continue;
    }
    const plain: Tile = `5${suit}`;
    const index = next.indexOf(plain);
    if (index >= 0) {
      next[index] = RED_FIVE[suit];
    }
  }
  return next;
}

/** One candidate input; undefined when the draft cannot be scored. */
function buildCandidate(random: Random, rule: RuleKind): HandInput | undefined {
  let shape: Tile[];
  try {
    shape = buildShape(random, rule);
  } catch (caught) {
    if (caught instanceof RetryShape) {
      return undefined;
    }
    throw caught;
  }
  const tiles = applyRedFives(random, rule, shape);
  const winningIndex = Math.floor(random() * tiles.length);
  const winningTile = tiles[winningIndex];
  if (winningTile === undefined) {
    return undefined;
  }
  const closedTiles = sortTiles(
    tiles.filter((_, index) => index !== winningIndex),
  );
  const seats = seatsFor(rule);
  const seatWind = pick(random, seats);
  const roundWind = pick(random, seats);
  const winMethod: WinMethod = random() < 0.6 ? 'ron' : 'tsumo';
  const discarders = seats.filter(seat => seat !== seatWind);
  const from = winMethod === 'ron' ? pick(random, discarders) : undefined;

  const riichiRoll = random();
  const doubleRiichi = riichiRoll < 0.15;
  const riichi = doubleRiichi || riichiRoll < 0.7;

  // Tenhou and chiihou cannot coexist with riichi, kita or the other flags.
  const specialRoll = random();
  const tenhou =
    !riichi &&
    winMethod === 'tsumo' &&
    seatWind === 'east' &&
    specialRoll < 0.05;
  const chiihou =
    !riichi &&
    winMethod === 'tsumo' &&
    seatWind !== 'east' &&
    specialRoll >= 0.05 &&
    specialRoll < 0.1;

  const used = tileCounts([...closedTiles, winningTile]);
  let kita = 0;
  if (rule === 'sanma' && !tenhou && !chiihou) {
    const left = MAX_COPIES - (used.get('4z') ?? 0);
    const roll = random();
    const wanted = roll < 0.18 ? 1 : roll < 0.24 ? 2 : 0;
    kita = Math.min(wanted, Math.max(0, left));
    if (kita > 0) {
      used.set('4z', (used.get('4z') ?? 0) + kita);
    }
  }

  const allowed = allowedPlainTiles(rule);
  const doraIndicator = pickIndicator(random, allowed, used);
  if (doraIndicator === undefined) {
    return undefined;
  }
  const doraIndicators = [doraIndicator];
  const uraIndicators: Tile[] = [];
  if (riichi) {
    const uraIndicator = pickIndicator(random, allowed, used);
    if (uraIndicator === undefined) {
      return undefined;
    }
    uraIndicators.push(uraIndicator);
  }

  let ippatsu = false;
  let haitei = false;
  let houtei = false;
  let chankan = false;
  let rinshan = false;
  if (!tenhou && !chiihou) {
    ippatsu = riichi && random() < 0.2;
    if (winMethod === 'ron') {
      chankan = random() < 0.08;
      houtei = !chankan && random() < 0.08;
    } else {
      rinshan = rule === 'sanma' && kita > 0 && random() < 0.25;
      haitei = !rinshan && random() < 0.08;
    }
  }

  // Chankan robs the fourth copy of the winning tile, so the hand holds none.
  if (
    chankan &&
    (tileCounts(closedTiles).get(normalizeTile(winningTile)) ?? 0) > 0
  ) {
    return undefined;
  }

  const input: HandInput = {
    chankan,
    chiihou,
    closedTiles,
    doraIndicators,
    doubleRiichi,
    from,
    haitei,
    honba: pick(random, HONBA_CHOICES),
    houtei,
    ippatsu,
    kita,
    melds: [],
    riichi,
    riichiSticks: 0,
    rinshan,
    roundWind,
    rule,
    rules: SOUL_RULES,
    seatWind,
    tenhou,
    uraIndicators,
    winMethod,
    winningTile,
    winningTileSet: true,
  };
  const scored = scoreHand(input);
  if (!scored.valid || scored.best === undefined) {
    return undefined;
  }
  return input;
}

/** Standard shape: four groups and a pair, or one of the special shapes. */
function buildShape(random: Random, rule: RuleKind): Tile[] {
  const roll = random();
  const allowed = allowedPlainTiles(rule);
  if (roll < 0.08) {
    const types = [...allowed];
    const hand: Tile[] = [];
    for (let index = 0; index < 7; index += 1) {
      const position = Math.floor(random() * types.length);
      const [tile] = types.splice(position, 1);
      if (tile === undefined) {
        break;
      }
      hand.push(tile, tile);
    }
    if (hand.length === 14) {
      return hand;
    }
  }
  if (roll > 0.96) {
    const duplicate = pick(random, ORPHANS);
    return [...ORPHANS, duplicate];
  }
  const runs = allowedRuns(rule);
  const hand: Tile[] = [];
  const counts = new Map<Tile, number>();
  const add = (tiles: readonly Tile[]): boolean => {
    for (const tile of tiles) {
      const next = (counts.get(tile) ?? 0) + 1;
      if (next > MAX_COPIES) {
        return false;
      }
      counts.set(tile, next);
      hand.push(tile);
    }
    return true;
  };
  for (let index = 0; index < 4; index += 1) {
    let tiles: Tile[];
    if (random() < 0.45 || runs.length === 0) {
      const tile = pick(random, allowed);
      tiles = [tile, tile, tile];
    } else {
      tiles = pick(random, runs);
    }
    if (!add(tiles)) {
      throw new RetryShape();
    }
  }
  const pair = pick(random, allowed);
  if (!add([pair, pair])) {
    throw new RetryShape();
  }
  return hand;
}

function expectedScore(
  input: HandInput,
  interpretation: ScoreInterpretation,
  interpretations: readonly ScoreInterpretation[],
): ExpectedScore {
  return {
    alternatives: interpretations.map(item => ({
      fu: item.fu,
      han: item.han,
      limit: item.limit,
      receipt: item.payment.totalReceipt,
      yaku: item.yaku,
    })),
    dora: interpretation.dora,
    fu: interpretation.fu,
    han: interpretation.han,
    limit: interpretation.limit,
    payment: interpretation.payment,
    seatDeltas: applyPayment(interpretation, input.seatWind, input.rule),
    yaku: interpretation.yaku,
  };
}

/** Small deterministic PRNG so a reported seed reproduces the same hand. */
function mulberry32(seed: number): Random {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(random: Random, items: readonly T[]): T {
  const item = items[Math.floor(random() * items.length)];
  if (item === undefined) {
    throw new Error('Cannot pick from an empty list');
  }
  return item;
}

/** Picks a plain indicator that still has a physical copy left. */
function pickIndicator(
  random: Random,
  allowed: readonly Tile[],
  used: Map<Tile, number>,
): Tile | undefined {
  const candidates = allowed.filter(
    tile => (used.get(tile) ?? 0) + 1 <= MAX_COPIES,
  );
  if (candidates.length === 0) {
    return undefined;
  }
  const tile = pick(random, candidates);
  used.set(tile, (used.get(tile) ?? 0) + 1);
  return tile;
}
