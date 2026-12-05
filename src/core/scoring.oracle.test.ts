import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { RIICHI_STICK_VALUE } from './payments';
import { ruleOptionsFor, seatCount } from './rules';
import { scoreHand } from './scoring';
import type {
  Direction,
  HandInput,
  LimitId,
  RuleKind,
  RuleOptions,
  ScoreInterpretation,
  ScoreResult,
} from './types';

/** Basic points of four stacked yakuman, the largest tier our preset pays. */
const QUADRUPLE_YAKUMAN_BASE = 8000 * 4;
/** The fixture holds 344 cases; a regression that stops cases running must fail. */
const MIN_CHECKED_CASES = 200;
/** Honba each tsumo payer adds, per honba. */
const TSUMO_HONBA_PER_PAYER = 100;
/**
 * Every yonma payment adds 300 per honba: the discarder's ron surcharge, or one
 * 100 share from each of the three tsumo payers.
 */
const YONMA_HONBA_RECEIPT = 300;

interface OracleCase {
  expected: OracleExpected;
  /** Index of the case in kobalab's `test/data/hule.json`. */
  id: number;
  input: OracleHandInput;
}

interface OracleExpected {
  basicPoints: number;
  /** `null` on a yakuman, where kobalab reports no fu. */
  fu: null | number;
  /** `null` on a yakuman; kazoe yakuman keeps its natural han count. */
  han: null | number;
  limit: LimitId | null;
  /** Winner receipt before honba and the riichi stick pot. */
  points: number;
}

interface OracleFixture {
  cases: OracleCase[];
  /** `git rev-parse HEAD` of the upstream checkout the cases came from. */
  commit: string;
  ruleOptions: RuleOptions;
  skipped: Record<string, number>;
  source: string;
}

/**
 * Every case stores the `HandInput` fields that differ from a default hand.
 * `rules` is shared by the whole fixture and merged in by `toHandInput`.
 */
type OracleHandInput = Omit<Partial<HandInput>, 'rules'> & {
  closedTiles: HandInput['closedTiles'];
  winMethod: HandInput['winMethod'];
  winningTile: HandInput['winningTile'];
};

const HAND_INPUT_DEFAULTS: Omit<
  HandInput,
  'closedTiles' | 'rules' | 'winningTile'
> = {
  chankan: false,
  chiihou: false,
  doraIndicators: [],
  doubleRiichi: false,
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
  rule: 'yonma',
  seatWind: 'east',
  tenhou: false,
  uraIndicators: [],
  winMethod: 'ron',
};

const FIXTURE = JSON.parse(
  readFileSync(
    new URL('./__fixtures__/kobalab-oracle.json', import.meta.url),
    'utf8',
  ),
) as OracleFixture;

/** Mismatches of one interpretation against its frozen expectation. */
function compare(
  best: ScoreInterpretation,
  expected: OracleExpected,
  honba: number,
): string[] {
  const problems: string[] = [];
  const points = fromPlayersBeforeHonba(best, honba);
  if (points !== expected.points) {
    problems.push(`points ${String(points)} != ${String(expected.points)}`);
  }
  if (best.basicPoints !== expected.basicPoints) {
    problems.push(
      `basic points ${String(best.basicPoints)} != ${String(expected.basicPoints)}`,
    );
  }
  if ((best.limit ?? null) !== expected.limit) {
    problems.push(`limit ${String(best.limit)} != ${String(expected.limit)}`);
  }
  if (expected.han !== null && best.han !== expected.han) {
    problems.push(`han ${String(best.han)} != ${String(expected.han)}`);
  }
  if (expected.fu !== null && best.fu !== expected.fu) {
    problems.push(`fu ${String(best.fu)} != ${String(expected.fu)}`);
  }
  return problems;
}

/**
 * kobalab reports only the highest payout, so the runner-up is checked locally:
 * the engine ranks interpretations by payout, and none may pay more than the
 * frozen expectation. A ranking that swapped the top two would show up as an
 * over-paying runner-up.
 */
function compareRanking(
  result: ScoreResult,
  expected: OracleExpected,
  honba: number,
): string[] {
  const problems: string[] = [];
  const receipts = result.interpretations.map(hit =>
    fromPlayersBeforeHonba(hit, honba),
  );
  const ranked = receipts.toSorted((left, right) => right - left);
  if (receipts.some((receipt, index) => receipt !== ranked[index])) {
    problems.push(`interpretations not ranked: ${receipts.join('/')}`);
  }
  for (const [index, receipt] of receipts.entries()) {
    if (receipt > expected.points) {
      problems.push(
        `interpretation ${String(index)} pays ${String(receipt)} > ` +
          String(expected.points),
      );
    }
  }
  return problems;
}

/** Mismatches of a tsumo split against the receipt kobalab's `defen` implies. */
function compareTsumo(
  best: ScoreInterpretation,
  expected: OracleExpected,
  hand: HandInput,
): string[] {
  const problems: string[] = [];
  const { payment } = best;
  if (payment.kind !== 'tsumo' || payment.tsumo === undefined) {
    return [`kind ${payment.kind} != tsumo`];
  }
  const { fromDealer, fromEachNonDealer } = payment.tsumo;
  const split = expectedTsumoSplit(
    best.basicPoints,
    hand.seatWind,
    hand.honba,
    hand.rule,
  );
  if (fromDealer !== split.fromDealer) {
    problems.push(
      `tsumo.fromDealer ${String(fromDealer)} != ${String(split.fromDealer)}`,
    );
  }
  if (fromEachNonDealer !== split.fromEachNonDealer) {
    problems.push(
      `tsumo.fromEachNonDealer ${String(fromEachNonDealer)} != ` +
        String(split.fromEachNonDealer),
    );
  }
  const fromPlayers = fromDealer + split.payers * fromEachNonDealer;
  if (payment.fromPlayers !== fromPlayers) {
    problems.push(
      `fromPlayers ${String(payment.fromPlayers)} != ${String(fromPlayers)}`,
    );
  }
  const stickBonus = hand.riichiSticks * RIICHI_STICK_VALUE;
  if (payment.riichiStickBonus !== stickBonus) {
    problems.push(
      `stick bonus ${String(payment.riichiStickBonus)} != ${String(stickBonus)}`,
    );
  }
  if (payment.totalReceipt !== fromPlayers + stickBonus) {
    problems.push(
      `total receipt ${String(payment.totalReceipt)} != ` +
        String(fromPlayers + stickBonus),
    );
  }
  // The split has to account for the frozen receipt once honba is applied;
  // kobalab's `defen` excludes the stick pot.
  const receipt = fromPlayers - YONMA_HONBA_RECEIPT * hand.honba;
  if (receipt !== expected.points) {
    problems.push(
      `split receipt ${String(receipt)} != ${String(expected.points)}`,
    );
  }
  return problems;
}

/**
 * Payer amounts and payer counts a tsumo splits into, recomputed from the base
 * points so the split fields are checked against the frozen total independently
 * of `payments.ts`. `payers` counts the seats paying `fromEachNonDealer`.
 */
function expectedTsumoSplit(
  basicPoints: number,
  winnerSeat: Direction,
  honba: number,
  rule: RuleKind,
): { fromDealer: number; fromEachNonDealer: number; payers: number } {
  const dealerAmount =
    roundUpToHundred(2 * basicPoints) + TSUMO_HONBA_PER_PAYER * honba;
  const childAmount =
    roundUpToHundred(basicPoints) + TSUMO_HONBA_PER_PAYER * honba;
  if (winnerSeat === 'east') {
    // Every other player is a child paying the dealer amount.
    return {
      fromDealer: 0,
      fromEachNonDealer: dealerAmount,
      payers: seatCount(rule) - 1,
    };
  }
  // The dealer pays double base, every other child the single base amount.
  return {
    fromDealer: dealerAmount,
    fromEachNonDealer: childAmount,
    payers: seatCount(rule) - 2,
  };
}

/**
 * kobalab's `defen` excludes honba, so subtracting our honba surcharge leaves
 * the receipt the frozen expectation records.
 */
function fromPlayersBeforeHonba(
  best: ScoreInterpretation,
  honba: number,
): number {
  return best.payment.fromPlayers - YONMA_HONBA_RECEIPT * honba;
}

/** Individual amounts are rounded up to the next 100, as `payments.ts` does. */
function roundUpToHundred(value: number): number {
  return Math.ceil(value / 100) * 100;
}

/**
 * A rule switch our preset does not reproduce is skipped and counted instead of
 * compared. The frozen kobalab cases use defaults our preset matches, so this
 * currently only guards future fixtures.
 */
function ruleSwitchSkip(expected: OracleExpected): string | undefined {
  if (expected.basicPoints > QUADRUPLE_YAKUMAN_BASE) {
    return 'stacked yakuman beyond quadruple';
  }
  return undefined;
}

function toHandInput(input: OracleHandInput, rules: RuleOptions): HandInput {
  return { ...HAND_INPUT_DEFAULTS, ...input, rules };
}

describe('@kobalab/majiang-core oracle', () => {
  it('generated under the 雀魂 preset our engine exposes', () => {
    expect(FIXTURE.ruleOptions).toEqual(ruleOptionsFor('yonma'));
  });

  it('names the upstream commit it was generated from', () => {
    expect(FIXTURE.source).toBe('https://github.com/kobalab/majiang-core.git');
    expect(FIXTURE.commit).toMatch(/^[\da-f]{40}$/);
  });

  it('reproduces the frozen han, fu, limit and payment', () => {
    const rules = ruleOptionsFor('yonma');
    const failures: string[] = [];
    const skips: string[] = [];
    let checked = 0;
    let multiInterpretation = 0;
    let tsumoChecked = 0;
    let tsumoSkipped = 0;
    const tsumoCases = FIXTURE.cases.filter(
      ({ input }) => input.winMethod === 'tsumo',
    ).length;

    for (const { expected, id, input } of FIXTURE.cases) {
      const ruleSwitch = ruleSwitchSkip(expected);
      if (ruleSwitch !== undefined) {
        skips.push(`#${String(id)} ${ruleSwitch}`);
        if (input.winMethod === 'tsumo') tsumoSkipped++;
        continue;
      }

      const hand = toHandInput(input, rules);
      const result = scoreHand(hand);
      const { best, errors, valid } = result;
      if (!valid || !best) {
        failures.push(`#${String(id)} rejected: ${errors.join(' ')}`);
        continue;
      }
      const problems = [
        ...compare(best, expected, hand.honba),
        ...compareRanking(result, expected, hand.honba),
      ];
      if (hand.winMethod === 'tsumo') {
        tsumoChecked++;
        problems.push(...compareTsumo(best, expected, hand));
      }
      if (result.interpretations.length > 1) multiInterpretation++;
      if (problems.length === 0) checked++;
      else failures.push(`#${String(id)}: ${problems.join(', ')}`);
    }

    if (skips.length > 0) console.log(skips.join('\n'));
    console.log(
      `kobalab oracle: ${String(checked)} checked ` +
        `(${String(tsumoChecked)} tsumo, ${String(multiInterpretation)} with ` +
        `alternatives), ${String(skips.length)} skipped, ` +
        `${String(failures.length)} failed.`,
    );
    expect(failures).toEqual([]);
    // Every case that is neither rejected nor skipped has to be compared.
    expect(checked).toBe(FIXTURE.cases.length - skips.length);
    expect(checked).toBeGreaterThan(MIN_CHECKED_CASES);
    // The split and ranking assertions only mean something if cases reach them.
    expect(tsumoChecked).toBe(tsumoCases - tsumoSkipped);
    expect(multiInterpretation).toBeGreaterThan(0);
  });
});
