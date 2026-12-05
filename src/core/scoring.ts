import { calculate, createGameState, createMeld } from 'riichi-score';
import type {
  FuListing,
  HandInput as LibraryHandInput,
  HandInterpretation as LibraryInterpretation,
  Meld,
  WinningTile,
  YakuListing,
} from 'riichi-score';

import {
  applyPayment,
  computeRonPayment,
  computeTsumoPayment,
} from './payments';
import {
  akaDoraFor,
  basicPointsFor,
  limitFor,
  limitMultiplier,
  seatsFor,
  YAKUMAN_HAN,
} from './rules';
import {
  countDora,
  countRedFives,
  formatTiles,
  isRedFive,
  isTile,
  isTileAllowedIn,
  normalizeTile,
  sortTiles,
  tileCounts,
} from './tiles';
import type {
  Direction,
  DoraCount,
  FuEntry,
  HandInput,
  MeldInput,
  Payment,
  RuleKind,
  RuleOptions,
  ScoreInterpretation,
  ScoreResult,
  Tile,
  YakuHit,
} from './types';

const TOTAL_HAND_TILES = 14;
/** A meld takes three of the fourteen hand slots, a four-tile kan included. */
const TILES_PER_MELD = 3;
const MAX_TILE_COPIES = 4;
/** The initial indicator plus one per kan. */
const MAX_INDICATORS = 5;
const MAX_KITA = 4;
const NORTH = '4z';

/** Seat deltas of a scored hand, re-exported here as the scoring entry point. */
export { applyPayment };

export interface HandValidation {
  /** Physically impossible input; `scoreHand` refuses to score it. */
  errors: string[];
  /** Legal but unusual input that changes how a value is read. */
  warnings: string[];
}

/**
 * Score a complete winning hand, folded from `riichi-score` (shapes, yaku, fu)
 * plus the rules this engine owns (han aggregation, limits, payments, dora).
 * Input problems are reported in `errors` instead of thrown.
 */
export function scoreHand(input: HandInput): ScoreResult {
  const { errors } = validateHandInput(input);
  if (errors.length > 0) return { errors, interpretations: [], valid: false };

  const result = calculate(toLibraryInput(input));
  if (!result.valid) {
    return { errors: result.errors, interpretations: [], valid: false };
  }

  const dora = countHandDora(input);
  const interpretations = result.handInterpretations
    .map(interpretation => toInterpretation(interpretation, dora, input))
    .toSorted(
      (left, right) => right.payment.totalReceipt - left.payment.totalReceipt,
    );
  return { best: interpretations[0], errors: [], interpretations, valid: true };
}

/** Problems in a hand input; `scoreHand` scores only an empty `errors` list. */
export function validateHandInput(input: HandInput): HandValidation {
  const errors: string[] = [];
  const warnings: string[] = [];
  const handTiles = handTilesOf(input);
  const declaredTiles: string[] = [
    ...handTiles,
    ...input.doraIndicators,
    ...input.uraIndicators,
  ];
  const physicalTiles = declaredTiles.filter(isTile);

  // Closed tiles exclude the winning tile, so a kan-free hand holds 14 - 1.
  const capacity =
    input.closedTiles.length + 1 + input.melds.length * TILES_PER_MELD;
  if (capacity !== TOTAL_HAND_TILES) {
    errors.push(
      `A winning hand has ${String(TOTAL_HAND_TILES)} tiles, found ${String(capacity)} with ${String(input.melds.length)} melds.`,
    );
  }

  for (const tile of declaredTiles) {
    if (!isTile(tile)) {
      errors.push(`Invalid tile: ${tile}.`);
      continue;
    }
    if (!isTileAllowedIn(input.rule, tile)) {
      errors.push(`${tile} is not used in ${input.rule}.`);
    }
  }

  if (input.doraIndicators.length > MAX_INDICATORS) {
    errors.push(
      `${String(input.doraIndicators.length)} dora indicators; a hand flips ${String(MAX_INDICATORS)} at most.`,
    );
  }
  if (input.uraIndicators.length > MAX_INDICATORS) {
    errors.push(
      `${String(input.uraIndicators.length)} ura indicators; a hand flips ${String(MAX_INDICATORS)} at most.`,
    );
  }

  // Indicators are separate physical tiles, so they share the four copies.
  for (const [tile, count] of tileCounts(physicalTiles)) {
    if (count > MAX_TILE_COPIES) {
      errors.push(`${String(count)} copies of ${tile}; only four exist.`);
    }
  }

  // One red five is printed per suit, so a second copy of either is impossible.
  for (const [tile, count] of tileCounts(physicalTiles.filter(isRedFive))) {
    if (count > 1) {
      errors.push(`${String(count)} red fives of ${tile}; one exists.`);
    }
  }

  if (!seatsFor(input.rule).includes(input.seatWind)) {
    errors.push(`Seat ${input.seatWind} does not exist in ${input.rule}.`);
  }
  if (!seatsFor(input.rule).includes(input.roundWind)) {
    errors.push(
      `Round wind ${input.roundWind} does not exist in ${input.rule}.`,
    );
  }
  if (!Number.isInteger(input.honba) || input.honba < 0) {
    errors.push(`Honba is a non-negative count; found ${String(input.honba)}.`);
  }
  if (!Number.isInteger(input.riichiSticks) || input.riichiSticks < 0) {
    errors.push(
      `Riichi sticks are a non-negative count; found ${String(input.riichiSticks)}.`,
    );
  }
  validateKita(input, handTiles, errors);
  validateRuleOptions(input.rules, errors);
  validateFlags(input, errors);
  validateWinMethod(input, errors);
  for (const meld of input.melds) validateMeld(meld, input, errors);

  // 裏ドラ is flipped only after a riichi win; the engine counts them as zero.
  if (input.uraIndicators.length > 0 && !input.riichi && !input.doubleRiichi) {
    warnings.push('Ura indicators are revealed only after a riichi win.');
  }
  return { errors, warnings };
}

/** 表/裏/赤/抜き北, recounted here because the library's dora math is 4p-only. */
function countHandDora(input: HandInput): DoraCount {
  const tiles = handTilesOf(input);
  const dora = countDora(input.doraIndicators, tiles, input.rule);
  const isRiichi = input.riichi || input.doubleRiichi;
  const ura = isRiichi ? countDora(input.uraIndicators, tiles, input.rule) : 0;
  const aka = countRedFives(tiles, input.rule);
  const kita = input.kita;
  return { aka, dora, kita, total: aka + dora + kita + ura, ura };
}

/** Every physical tile of the hand, the fourth kan tile included. */
function handTilesOf(input: HandInput): Tile[] {
  return [
    ...input.closedTiles,
    input.winningTile,
    ...input.melds.flatMap(meld => meld.tiles),
  ];
}

/** Already sorted and normalised, so ranks differ by exactly one within a suit. */
function isRunOfThree(tiles: Tile[]): boolean {
  const [first, second, third] = tiles;
  if (first === undefined || second === undefined || third === undefined) {
    return false;
  }
  if (first[1] === 'z') return false;
  return (
    second[1] === first[1] &&
    third[1] === first[1] &&
    Number(second[0]) - Number(first[0]) === 1 &&
    Number(third[0]) - Number(second[0]) === 1
  );
}

/** The seat that discards before `seat`, the only source of a chi. */
function previousSeat(seat: Direction, rule: RuleKind): Direction {
  const seats = seatsFor(rule);
  const index = seats.indexOf(seat);
  return seats[(index - 1 + seats.length) % seats.length] ?? seat;
}

function toFuEntry(listing: FuListing): FuEntry {
  return { reason: listing.reason, value: listing.value };
}

function toInterpretation(
  listing: LibraryInterpretation,
  dora: DoraCount,
  input: HandInput,
): ScoreInterpretation {
  const yaku = listing.yaku.map(toYakuHit);
  const yakuHan = yaku.reduce((total, hit) => total + hit.han, 0);
  const yakumanMultiplier = yaku.reduce(
    (total, hit) => total + limitMultiplier(hit.limit),
    0,
  );
  // A yakuman pays a fixed amount, so dora is shown but never added on.
  const han = yakumanMultiplier > 0 ? yakuHan : yakuHan + dora.total;
  const fu = listing.fu;
  const basicPoints = basicPointsFor(han, fu, yakumanMultiplier, input.rules);
  const shared = {
    basicPoints,
    dora: { ...dora },
    fu,
    fuEntries: listing.fuList.map(toFuEntry),
    han,
    isStandardHand: listing.isStandardHand === true,
    limit: limitFor(han, fu, yakumanMultiplier, input.rules),
    payment: toPayment(basicPoints, input),
    rawFu: listing.rawFu,
    waitType: listing.waitType,
    yaku,
    yakuHan,
  };
  if (listing.isStandardHand) {
    return { ...shared, groups: listing.groups, pair: listing.pair };
  }
  return { ...shared, tiles: listing.tiles };
}

/**
 * The library rehydrates red fives into its groups before yaku detection and
 * derives a run's start from the tile rank, so a red five reaching it corrupts
 * every run-based yaku. Hand shapes are identical without red fives, so only
 * plain fives are passed; `countHandDora` reads the original input instead.
 */
function toLibraryInput(input: HandInput): LibraryHandInput {
  return {
    closedTiles: input.closedTiles.map(normalizeTile),
    gameState: createGameState({
      doraIndicators: [],
      honbaCount: input.honba,
      isChankan: input.chankan,
      isChiihou: input.chiihou,
      isDoubleRiichi: input.doubleRiichi,
      isHaitei: input.haitei,
      isHoutei: input.houtei,
      isIppatsu: input.ippatsu,
      isRiichi: input.riichi,
      isRinshan: input.rinshan,
      isTenhou: input.tenhou,
      roundWind: input.roundWind,
      ruleset: { ...input.rules, akaDora: akaDoraFor(input.rule) },
      seatWind: input.seatWind,
      uradoraIndicators: [],
    }),
    openMelds: input.melds.map(toLibraryMeld),
    winningTile: toLibraryWinningTile(input),
  };
}

function toLibraryMeld(meld: MeldInput): Meld {
  const tiles = meld.tiles.map(normalizeTile);
  if (meld.kind === 'ankan') return createMeld({ tiles, type: 'ankan' });
  const { calledIndex, from } = meld;
  if (from === undefined || calledIndex === undefined) {
    throw new Error(
      `A ${meld.kind} meld needs its source seat and called index`,
    );
  }
  return createMeld({
    calledIndex,
    from,
    tiles,
    type:
      meld.kind === 'chi' ? 'run' : meld.kind === 'pon' ? 'triplet' : meld.kind,
  });
}

function toLibraryWinningTile(input: HandInput): WinningTile {
  const tile = normalizeTile(input.winningTile);
  if (input.winMethod === 'tsumo') return { isTsumo: true, tile };
  if (input.from === undefined)
    throw new Error('A ron win needs the seat that discarded');
  return { from: input.from, tile };
}

function toPayment(basicPoints: number, input: HandInput): Payment {
  const shared = {
    basicPoints,
    honba: input.honba,
    riichiSticks: input.riichiSticks,
    rule: input.rule,
    winnerSeat: input.seatWind,
  };
  if (input.winMethod === 'tsumo') return computeTsumoPayment(shared);
  if (input.from === undefined) {
    throw new Error('A ron win needs the seat that discarded');
  }
  return computeRonPayment({ ...shared, from: input.from });
}

function toYakuHit(listing: YakuListing): YakuHit {
  const multiplier = limitMultiplier(listing.limit);
  if (multiplier === 0) return { han: listing.han, name: listing.name };
  return {
    han: YAKUMAN_HAN * multiplier,
    limit: listing.limit,
    name: listing.name,
  };
}

/** Situations that could not have happened in that combination. */
function validateFlags(input: HandInput, errors: string[]): void {
  const hasKan = input.melds.some(
    meld =>
      meld.kind === 'daiminkan' ||
      meld.kind === 'ankan' ||
      meld.kind === 'shouminkan',
  );
  // Rinshan draws the replacement tile of a kan, or of a 北 set aside in sanma.
  if (input.rinshan && !hasKan && !(input.rule === 'sanma' && input.kita > 0)) {
    errors.push('Rinshan needs a kan, or a 北 set aside in sanma.');
  }
  // Chankan robs the fourth tile of a shouminkan.
  if (input.chankan && !input.melds.some(meld => meld.kind === 'shouminkan')) {
    errors.push('Chankan robs a shouminkan.');
  }
  // The last draw is not a discard and not a rinshan draw.
  if (input.haitei && input.houtei) {
    errors.push('Haitei and houtei are mutually exclusive.');
  }
  if (input.haitei && input.rinshan) {
    errors.push('Haitei and rinshan are mutually exclusive.');
  }
  // Tenhou is the dealer's first draw, chiihou a non-dealer's; neither has honba.
  if (input.tenhou && input.chiihou) {
    errors.push('Tenhou and chiihou are mutually exclusive.');
  }
  if ((input.tenhou || input.chiihou) && input.honba > 0) {
    errors.push('Tenhou and chiihou need honba 0.');
  }
  if ((input.tenhou || input.chiihou) && (input.riichi || input.doubleRiichi)) {
    errors.push('Tenhou and chiihou cannot declare riichi.');
  }
  // Double riichi is the first-turn riichi; ippatsu is the one shot after one.
  if (input.doubleRiichi && !input.riichi) {
    errors.push('Double riichi includes a riichi declaration.');
  }
  if (input.ippatsu && !input.riichi && !input.doubleRiichi) {
    errors.push('Ippatsu needs a riichi declaration.');
  }
}

/** 北 set aside as kita and 北 held as tiles share the same four copies. */
function validateKita(
  input: HandInput,
  handTiles: Tile[],
  errors: string[],
): void {
  if (
    !Number.isInteger(input.kita) ||
    input.kita < 0 ||
    input.kita > MAX_KITA
  ) {
    errors.push(
      `Kita is a count of 0-${String(MAX_KITA)}; found ${String(input.kita)}.`,
    );
    return;
  }
  if (input.kita > 0 && input.rule !== 'sanma') {
    errors.push('Kita can only be declared in sanma.');
  }
  const held = tileCounts(handTiles).get(NORTH) ?? 0;
  if (input.kita + held > MAX_TILE_COPIES) {
    errors.push(
      `${String(input.kita + held)} 北 between the declared kita and the hand; only four exist.`,
    );
  }
}

function validateMeld(
  meld: MeldInput,
  input: HandInput,
  errors: string[],
): void {
  const label = `${meld.kind} ${formatTiles(meld.tiles)}`;
  const expectedSize = meld.kind === 'chi' || meld.kind === 'pon' ? 3 : 4;
  if (meld.tiles.length !== expectedSize) {
    errors.push(
      `A ${meld.kind} is ${String(expectedSize)} tiles; found ${String(meld.tiles.length)}.`,
    );
    return;
  }

  const tiles = sortTiles(meld.tiles).map(normalizeTile);
  if (meld.kind === 'chi') {
    if (input.rule === 'sanma') errors.push(`Sanma has no chi: ${label}.`);
    if (!isRunOfThree(tiles)) errors.push(`${label} is not a sequence.`);
  } else if (new Set(tiles).size !== 1) {
    errors.push(`${label} is not a set of identical tiles.`);
  }

  if (meld.kind === 'ankan') {
    if (meld.from !== undefined)
      errors.push(`An ankan is never called: ${label}.`);
    if (meld.calledIndex !== undefined) {
      errors.push(`An ankan has no called tile: ${label}.`);
    }
    return;
  }

  if (meld.from === undefined) {
    errors.push(`A ${meld.kind} needs the seat it was called from: ${label}.`);
  } else if (meld.from === input.seatWind) {
    errors.push(`A player cannot call from their own discard: ${label}.`);
  } else if (!seatsFor(input.rule).includes(meld.from)) {
    errors.push(`Seat ${meld.from} does not exist in ${input.rule}: ${label}.`);
  } else if (meld.kind === 'chi') {
    // A chi calls the discard the previous seat just made.
    const kamicha = previousSeat(input.seatWind, input.rule);
    if (meld.from !== kamicha) {
      errors.push(
        `${label} can only chi from ${kamicha}, called from ${meld.from}.`,
      );
    }
  }

  const { calledIndex } = meld;
  if (calledIndex === undefined) {
    errors.push(`A ${meld.kind} needs the index of the called tile: ${label}.`);
  } else if (
    !Number.isInteger(calledIndex) ||
    calledIndex < 0 ||
    calledIndex >= meld.tiles.length
  ) {
    errors.push(
      `Called tile index ${String(calledIndex)} is outside a ${meld.kind} of ${String(meld.tiles.length)} tiles.`,
    );
  }
}

/**
 * `HandInput` carries both a rule kind and the resolved switches, so the
 * switches are re-checked against their allowed values here. Both rule kinds
 * share the 雀魂 preset (`ruleOptionsFor`), so there is no rule-specific value to
 * compare.
 */
function validateRuleOptions(options: RuleOptions, errors: string[]): void {
  const switches: Record<string, unknown> = {
    ...options.doubleYakuman,
    doubleWindPairFu: options.doubleWindPairFu,
    kansaiChiitoitsu: options.kansaiChiitoitsu,
    kazoeYakuman: options.kazoeYakuman,
    kiriageMangan: options.kiriageMangan,
    openPinfuMinimumFu: options.openPinfuMinimumFu,
    openTanyao: options.openTanyao,
  };
  const choices: Record<string, readonly unknown[]> = {
    doubleWindPairFu: [2, 4],
    openPinfuMinimumFu: [20, 30],
  };
  for (const [name, value] of Object.entries(switches)) {
    const allowed = choices[name];
    if (allowed === undefined) {
      if (typeof value !== 'boolean') {
        errors.push(
          `Rule switch ${name} is a boolean; found ${String(value)}.`,
        );
      }
      continue;
    }
    if (!allowed.includes(value)) {
      errors.push(
        `Rule switch ${name} is one of ${allowed.join('/')}; found ${String(value)}.`,
      );
    }
  }
}

function validateWinMethod(input: HandInput, errors: string[]): void {
  const isTsumo = input.winMethod === 'tsumo';
  if (isTsumo && input.from !== undefined) {
    errors.push('A tsumo win has no discarder.');
  }
  if (!isTsumo && input.from === undefined) {
    errors.push('A ron win needs the seat that discarded the winning tile.');
  }
  if (!isTsumo && input.from === input.seatWind) {
    errors.push('A player cannot win on their own discard.');
  }
  if (input.from !== undefined && !seatsFor(input.rule).includes(input.from)) {
    errors.push(`Seat ${input.from} does not exist in ${input.rule}.`);
  }

  // Haitei and rinshan are self-draws; houtei and chankan are claims.
  if (input.haitei && !isTsumo) errors.push('Haitei is a tsumo win.');
  if (input.rinshan && !isTsumo) errors.push('Rinshan is a tsumo win.');
  if (input.houtei && isTsumo) errors.push('Houtei is a ron win.');
  if (input.chankan && isTsumo) errors.push('Chankan is a ron win.');
  if (input.tenhou && (!isTsumo || input.seatWind !== 'east')) {
    errors.push('Tenhou is the dealer winning on the first draw.');
  }
  if (input.chiihou && (!isTsumo || input.seatWind === 'east')) {
    errors.push('Chiihou is a non-dealer winning on the first draw.');
  }
}
