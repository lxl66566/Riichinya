import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { ruleOptionsFor } from './rules';
import { scoreHand } from './scoring';
import type {
  HandInput,
  LimitId,
  RuleOptions,
  ScoreInterpretation,
} from './types';

/** Basic points of four stacked yakuman, the largest tier our preset pays. */
const QUADRUPLE_YAKUMAN_BASE = 8000 * 4;
/** The fixture holds 344 cases; a regression that stops cases running must fail. */
const MIN_CHECKED_CASES = 200;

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
 * kobalab's `defen` excludes honba. Our yonma payments add 300 per honba
 * either way (ron, or three tsumo payers at 100 each), so subtracting it
 * leaves the payment the frozen expectation records.
 */
function fromPlayersBeforeHonba(
  best: ScoreInterpretation,
  honba: number,
): number {
  return best.payment.fromPlayers - 300 * honba;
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

    for (const { expected, id, input } of FIXTURE.cases) {
      const ruleSwitch = ruleSwitchSkip(expected);
      if (ruleSwitch !== undefined) {
        skips.push(`#${String(id)} ${ruleSwitch}`);
        continue;
      }

      const { best, errors, valid } = scoreHand(toHandInput(input, rules));
      if (!valid || !best) {
        failures.push(`#${String(id)} rejected: ${errors.join(' ')}`);
        continue;
      }
      const problems = compare(best, expected, input.honba ?? 0);
      if (problems.length === 0) checked++;
      else failures.push(`#${String(id)}: ${problems.join(', ')}`);
    }

    if (skips.length > 0) console.log(skips.join('\n'));
    console.log(
      `kobalab oracle: ${String(checked)} checked, ` +
        `${String(skips.length)} skipped, ${String(failures.length)} failed.`,
    );
    expect(failures).toEqual([]);
    // Every case that is neither rejected nor skipped has to be compared.
    expect(checked).toBe(FIXTURE.cases.length - skips.length);
    expect(checked).toBeGreaterThan(MIN_CHECKED_CASES);
  });
});
