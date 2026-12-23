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
  MAX_YAKUMAN_MULTIPLIER,
  seatsFor,
  YAKUMAN_HAN,
} from './rules';
import {
  countRedFives,
  formatTiles,
  isRedFive,
  isTile,
  isTileAllowedIn,
  nextDoraTile,
  normalizeTile,
  sortTiles,
  tileCounts,
} from './tiles';
import type {
  DoraCount,
  FuEntry,
  HandInput,
  MeldInput,
  Payment,
  RuleOptions,
  ScoreInterpretation,
  ScoreResult,
  Tile,
  YakuHit,
} from './types';
import {
  createValidationIssue,
  type HandValidationIssue,
  type ValidationCode,
  type ValidationParams,
} from './validation-messages';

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
  errors: HandValidationIssue[];
  /** Legal but unusual input that changes how a value is read. */
  warnings: HandValidationIssue[];
}

/**
 * Score a complete winning hand, folded from `riichi-score` (shapes, yaku, fu)
 * plus the rules this engine owns (han aggregation, limits, payments, dora).
 * Input problems are reported in `errors` instead of thrown.
 */
export function scoreHand(input: HandInput): ScoreResult {
  const { errors } = validateHandInput(input);
  if (errors.length > 0) {
    return {
      errors: errors.map(issue => issue.message),
      interpretations: [],
      valid: false,
    };
  }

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
  const errors: HandValidationIssue[] = [];
  const warnings: HandValidationIssue[] = [];
  const handTiles = handTilesOf(input);
  const hasWinning = hasWinningTile(input);
  const declaredTiles: string[] = [
    ...handTiles,
    ...input.doraIndicators,
    ...input.uraIndicators,
  ];
  // 拔北 shares the four physical 北 copies with the hand and the indicators.
  const kitaInRange =
    Number.isInteger(input.kita) && input.kita >= 0 && input.kita <= MAX_KITA;
  if (!kitaInRange) {
    fail(errors, 'kita-range', { kita: input.kita, max: MAX_KITA });
  } else if (input.kita > 0 && input.rule !== 'sanma') {
    fail(errors, 'kita-needs-sanma');
  }
  const kitaTiles = kitaInRange ? kitaNorths(input.kita) : [];
  // Ura indicators are physical tiles of the dead wall even while no riichi is
  // declared; `countHandDora` decides whether they score.
  const physicalTiles = [
    ...handTiles,
    ...input.doraIndicators,
    ...input.uraIndicators,
    ...kitaTiles,
  ].filter(isTile);

  // Closed tiles exclude the winning tile, so a kan-free complete hand holds
  // 14 - 1 closed tiles beside the winning tile.
  const capacity =
    input.closedTiles.length +
    (hasWinning ? 1 : 0) +
    input.melds.length * TILES_PER_MELD;
  if (capacity !== TOTAL_HAND_TILES) {
    fail(errors, 'hand-size', { found: capacity, melds: input.melds.length });
  }

  for (const tile of declaredTiles) {
    if (!isTile(tile)) {
      fail(errors, 'invalid-tile', { tile });
      continue;
    }
    if (!isTileAllowedIn(input.rule, tile)) {
      fail(errors, 'tile-not-in-rule', { rule: input.rule, tile });
    }
  }

  if (input.doraIndicators.length > MAX_INDICATORS) {
    fail(errors, 'dora-indicator-limit', {
      count: input.doraIndicators.length,
      max: MAX_INDICATORS,
    });
  }
  if (input.uraIndicators.length > MAX_INDICATORS) {
    fail(errors, 'ura-indicator-limit', {
      count: input.uraIndicators.length,
      max: MAX_INDICATORS,
    });
  }

  // Indicators and 拔北 are separate physical tiles, so they share the four
  // copies with the hand.
  for (const [tile, count] of tileCounts(physicalTiles)) {
    if (count > MAX_TILE_COPIES) {
      fail(errors, 'tile-copy-limit', { count, tile });
    }
  }

  // One red five is printed per suit, so a second copy of either is impossible.
  for (const [tile, count] of tileCounts(physicalTiles.filter(isRedFive))) {
    if (count > 1) {
      fail(errors, 'red-five-limit', { count, tile });
    }
  }

  if (!seatsFor(input.rule).includes(input.seatWind)) {
    fail(errors, 'seat-not-in-rule', {
      rule: input.rule,
      seat: input.seatWind,
    });
  }
  if (!seatsFor(input.rule).includes(input.roundWind)) {
    fail(errors, 'round-wind-not-in-rule', {
      rule: input.rule,
      wind: input.roundWind,
    });
  }
  if (!Number.isInteger(input.honba) || input.honba < 0) {
    fail(errors, 'honba-invalid', { honba: input.honba });
  }
  if (!Number.isInteger(input.riichiSticks) || input.riichiSticks < 0) {
    fail(errors, 'riichi-stick-invalid', { sticks: input.riichiSticks });
  }
  validateRuleOptions(input.rules, errors);
  validateFlags(input, errors);
  validateWinMethod(input, errors);
  for (const meld of input.melds) validateMeld(meld, input, errors);

  // 裏ドラ is flipped only after a riichi win; the engine counts them as zero.
  if (input.uraIndicators.length > 0 && !input.riichi && !input.doubleRiichi) {
    fail(warnings, 'ura-needs-riichi');
  }
  // Ura indicators sit beneath the dora indicators, one per flipped dora.
  if (input.uraIndicators.length > input.doraIndicators.length) {
    fail(warnings, 'ura-exceeds-dora', {
      count: input.uraIndicators.length,
      max: input.doraIndicators.length,
    });
  }
  // The initial flip plus one per own kan (and per 北 set aside in sanma)
  // explains more indicators; other players' kans also flip indicators, so a
  // surplus is only a hint.
  const expectedIndicators =
    1 +
    input.melds.filter(isKanMeld).length +
    (input.rule === 'sanma' && kitaInRange ? input.kita : 0);
  if (input.doraIndicators.length > expectedIndicators) {
    fail(warnings, 'dora-indicator-exceeds-kans', {
      count: input.doraIndicators.length,
      expected: expectedIndicators,
    });
  }
  return { errors, warnings };
}

/** 表/裏/赤/抜き北, recounted here because the library's dora math is 4p-only. */
function countHandDora(input: HandInput): DoraCount {
  // A 3z indicator names 4z the dora tile, so extracted 北 count as well.
  const tiles: Tile[] = [...handTilesOf(input), ...kitaNorths(input.kita)];
  const counts = tileCounts(tiles);
  const sumIndicators = (indicators: readonly Tile[]): number =>
    indicators.reduce(
      (total, indicator) =>
        total + (counts.get(nextDoraTile(indicator, input.rule)) ?? 0),
      0,
    );
  const dora = sumIndicators(input.doraIndicators);
  const isRiichi = input.riichi || input.doubleRiichi;
  const ura = isRiichi ? sumIndicators(input.uraIndicators) : 0;
  const aka = countRedFives(tiles, input.rule);
  const kita = input.kita;
  return { aka, dora, kita, total: aka + dora + kita + ura, ura };
}

/**
 * Reports one problem. `params` builds both the English `message` and the
 * Chinese text the calculator renders, so they cannot drift apart.
 */
function fail(
  issues: HandValidationIssue[],
  code: ValidationCode,
  params?: ValidationParams,
): void {
  issues.push(createValidationIssue(code, params));
}

/** Every physical tile of the hand, the fourth kan tile included. */
function handTilesOf(input: HandInput): Tile[] {
  return [
    ...input.closedTiles,
    ...(hasWinningTile(input) ? [input.winningTile] : []),
    ...input.melds.flatMap(meld => meld.tiles),
  ];
}

function hasWinningTile(input: HandInput): boolean {
  return input.winningTileSet !== false;
}

function isKanMeld(meld: MeldInput): boolean {
  return (
    meld.kind === 'daiminkan' ||
    meld.kind === 'ankan' ||
    meld.kind === 'shouminkan'
  );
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

/** The physical 北 tiles a `kita` count set aside; they count as dora tiles. */
function kitaNorths(count: number): Tile[] {
  return Array.from<Tile>({ length: count }).fill(NORTH);
}

/** Params of one meld label, built only when a problem is reported. */
function meldParams(meld: MeldInput): ValidationParams {
  return { kind: meld.kind, tiles: formatTiles(meld.tiles) };
}

function toFuEntry(listing: FuListing): FuEntry {
  return { reason: listing.reason, value: listing.value };
}

function toInterpretation(
  listing: LibraryInterpretation,
  dora: DoraCount,
  input: HandInput,
): ScoreInterpretation {
  const hits = listing.yaku.map(toYakuHit);
  const yakumanHits = hits.filter(hit => hit.limit !== undefined);
  // A yakuman hand counts only its yakuman yaku: the fixed tier replaces both
  // the ordinary yaku and dora beside it. The real stack is capped with the
  // payout tiers, so `yakuHan`, `han` and the limit agree.
  const yaku = yakumanHits.length > 0 ? yakumanHits : hits;
  const yakumanMultiplier =
    yakumanHits.length === 0
      ? 0
      : Math.min(
          yakumanHits.reduce(
            (total, hit) => total + limitMultiplier(hit.limit),
            0,
          ),
          MAX_YAKUMAN_MULTIPLIER,
        );
  const yakuHan =
    yakumanMultiplier > 0
      ? YAKUMAN_HAN * yakumanMultiplier
      : yaku.reduce((total, hit) => total + hit.han, 0);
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
function validateFlags(input: HandInput, errors: HandValidationIssue[]): void {
  const hasKan = input.melds.some(isKanMeld);
  // An ankan stays closed, so riichi survives beside ankans only.
  const hasOpenMeld = input.melds.some(meld => meld.kind !== 'ankan');
  if ((input.riichi || input.doubleRiichi) && hasOpenMeld) {
    fail(errors, 'riichi-needs-closed-hand');
  }
  // Rinshan draws the replacement tile of a kan, or of a 北 set aside in sanma.
  if (input.rinshan && !hasKan && !(input.rule === 'sanma' && input.kita > 0)) {
    fail(errors, 'rinshan-needs-kan');
  }
  // The last draw is not a discard and not a rinshan draw.
  if (input.haitei && input.houtei) {
    fail(errors, 'haitei-houtei-conflict');
  }
  if (input.haitei && input.rinshan) {
    fail(errors, 'haitei-rinshan-conflict');
  }
  // A kan upgrade is not a discard, so chankan cannot win on the last one.
  if (input.houtei && input.chankan) {
    fail(errors, 'houtei-chankan-conflict');
  }
  // Tenhou is the dealer's first draw, chiihou a non-dealer's.
  if (input.tenhou && input.chiihou) {
    fail(errors, 'tenhou-chiihou-conflict');
  }
  // The first draw happens before any call, so no meld of any kind can exist.
  if ((input.tenhou || input.chiihou) && input.melds.length > 0) {
    fail(errors, 'tenhou-meld-conflict');
  }
  // The first tile comes from the wall, never a kan replacement tile.
  if ((input.tenhou || input.chiihou) && input.rinshan) {
    fail(errors, 'tenhou-rinshan-conflict');
  }
  if ((input.tenhou || input.chiihou) && input.kita > 0) {
    fail(errors, 'tenhou-kita-conflict');
  }
  // The first tile of the wall is never its last.
  if ((input.tenhou || input.chiihou) && input.haitei) {
    fail(errors, 'tenhou-haitei-conflict');
  }
  if ((input.tenhou || input.chiihou) && (input.riichi || input.doubleRiichi)) {
    fail(errors, 'tenhou-riichi-conflict');
  }
  // Double riichi is the first-turn riichi; ippatsu is the one shot after one.
  if (input.doubleRiichi && !input.riichi) {
    fail(errors, 'double-riichi-needs-riichi');
  }
  if (input.ippatsu && !input.riichi && !input.doubleRiichi) {
    fail(errors, 'ippatsu-needs-riichi');
  }
}

function validateMeld(
  meld: MeldInput,
  input: HandInput,
  errors: HandValidationIssue[],
): void {
  const expectedSize = meld.kind === 'chi' || meld.kind === 'pon' ? 3 : 4;
  if (meld.tiles.length !== expectedSize) {
    fail(errors, 'meld-size', {
      expected: expectedSize,
      found: meld.tiles.length,
      kind: meld.kind,
    });
    return;
  }

  const tiles = sortTiles(meld.tiles).map(normalizeTile);
  if (meld.kind === 'chi') {
    if (input.rule === 'sanma') {
      fail(errors, 'sanma-has-no-chi', meldParams(meld));
    }
    if (!isRunOfThree(tiles)) {
      fail(errors, 'chi-not-a-run', meldParams(meld));
    }
  } else if (new Set(tiles).size !== 1) {
    fail(errors, 'meld-not-identical', meldParams(meld));
  }

  if (meld.kind === 'ankan') {
    if (meld.from !== undefined) {
      fail(errors, 'ankan-has-caller', meldParams(meld));
    }
    if (meld.calledIndex !== undefined) {
      fail(errors, 'ankan-has-called-tile', meldParams(meld));
    }
    return;
  }

  if (meld.from === undefined) {
    fail(errors, 'meld-needs-caller', meldParams(meld));
  } else if (meld.from === input.seatWind) {
    fail(errors, 'meld-from-self', meldParams(meld));
  } else if (!seatsFor(input.rule).includes(meld.from)) {
    fail(errors, 'meld-seat-not-in-rule', {
      ...meldParams(meld),
      rule: input.rule,
      seat: meld.from,
    });
  } else if (meld.kind === 'chi') {
    // A chi calls the discard the previous seat just made. `at` wraps, so the
    // discarder before the first seat is the last seat. A seat outside the
    // rule has no previous seat and is already reported as its own problem.
    const seats = seatsFor(input.rule);
    const seatIndex = seats.indexOf(input.seatWind);
    const kamicha = seatIndex === -1 ? undefined : seats.at(seatIndex - 1);
    if (kamicha !== undefined && meld.from !== kamicha) {
      fail(errors, 'chi-wrong-caller', {
        ...meldParams(meld),
        from: meld.from,
        kamicha,
      });
    }
  }

  const { calledIndex } = meld;
  if (calledIndex === undefined) {
    fail(errors, 'meld-needs-called-tile', meldParams(meld));
  } else if (
    !Number.isInteger(calledIndex) ||
    calledIndex < 0 ||
    calledIndex >= meld.tiles.length
  ) {
    fail(errors, 'called-tile-out-of-range', {
      index: calledIndex,
      kind: meld.kind,
      size: meld.tiles.length,
    });
  }
}

/**
 * `HandInput` carries both a rule kind and the resolved switches, so the
 * switches are re-checked against their allowed values here. Both rule kinds
 * share the 雀魂 preset (`ruleOptionsFor`), so there is no rule-specific value to
 * compare.
 */
function validateRuleOptions(
  options: RuleOptions,
  errors: HandValidationIssue[],
): void {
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
        fail(errors, 'rule-switch-not-boolean', {
          name,
          value: String(value),
        });
      }
      continue;
    }
    if (!allowed.includes(value)) {
      fail(errors, 'rule-switch-not-allowed', {
        allowed: allowed.join('/'),
        name,
        value: String(value),
      });
    }
  }
}

function validateWinMethod(
  input: HandInput,
  errors: HandValidationIssue[],
): void {
  const isTsumo = input.winMethod === 'tsumo';
  if (isTsumo && input.from !== undefined) {
    fail(errors, 'tsumo-has-discarder');
  }
  if (!isTsumo && input.from === undefined) {
    fail(errors, 'ron-needs-discarder');
  }
  if (!isTsumo && input.from === input.seatWind) {
    fail(errors, 'ron-from-self');
  }
  if (input.from !== undefined && !seatsFor(input.rule).includes(input.from)) {
    fail(errors, 'seat-not-in-rule', {
      rule: input.rule,
      seat: input.from,
    });
  }

  // Haitei and rinshan are self-draws; houtei and chankan are claims.
  if (input.haitei && !isTsumo) fail(errors, 'haitei-needs-tsumo');
  if (input.rinshan && !isTsumo) fail(errors, 'rinshan-needs-tsumo');
  if (input.houtei && isTsumo) fail(errors, 'houtei-needs-ron');
  if (input.chankan && isTsumo) fail(errors, 'chankan-needs-ron');
  // Chankan robs the fourth copy added to the opponent's kan, so the winner
  // holds no copy of the winning tile beside the tile just won.
  if (input.chankan) {
    const fullHand = [
      ...input.closedTiles,
      input.winningTile,
      ...input.melds.flatMap(meld => meld.tiles),
    ];
    const held =
      tileCounts(fullHand).get(normalizeTile(input.winningTile)) ?? 0;
    if (held > 1) {
      fail(errors, 'chankan-winning-tile-held', { tile: input.winningTile });
    }
  }
  if (input.tenhou && (!isTsumo || input.seatWind !== 'east')) {
    fail(errors, 'tenhou-invalid');
  }
  if (input.chiihou && (!isTsumo || input.seatWind === 'east')) {
    fail(errors, 'chiihou-invalid');
  }
}
