import { describe, expect, it } from 'vitest';

import { formatValidationIssue, localizeEngineError } from '../i18n/validation';
import { VALIDATION_MESSAGES_JA } from '../i18n/validation-ja';
import {
  createValidationIssue,
  VALIDATION_MESSAGES,
  VALIDATION_MESSAGES_EN,
  type ValidationCode,
  type ValidationParams,
} from './validation-messages';

/** Every problem the scoring engine can report; a new code must be added here. */
const CODES: readonly ValidationCode[] = [
  'ankan-has-called-tile',
  'ankan-has-caller',
  'called-tile-out-of-range',
  'chankan-needs-ron',
  'chankan-winning-tile-held',
  'chi-not-a-run',
  'chi-wrong-caller',
  'chiihou-invalid',
  'dora-indicator-exceeds-kans',
  'dora-indicator-limit',
  'double-riichi-needs-riichi',
  'hand-size',
  'haitei-houtei-conflict',
  'haitei-needs-tsumo',
  'haitei-rinshan-conflict',
  'honba-invalid',
  'houtei-chankan-conflict',
  'houtei-needs-ron',
  'invalid-tile',
  'ippatsu-needs-riichi',
  'kita-needs-sanma',
  'kita-range',
  'meld-from-self',
  'meld-needs-called-tile',
  'meld-needs-caller',
  'meld-not-identical',
  'meld-seat-not-in-rule',
  'meld-size',
  'red-five-limit',
  'riichi-needs-closed-hand',
  'riichi-stick-invalid',
  'rinshan-needs-kan',
  'rinshan-needs-tsumo',
  'ron-from-self',
  'ron-needs-discarder',
  'round-wind-not-in-rule',
  'rule-switch-not-allowed',
  'rule-switch-not-boolean',
  'sanma-has-no-chi',
  'seat-not-in-rule',
  'tenhou-chiihou-conflict',
  'tenhou-haitei-conflict',
  'tenhou-invalid',
  'tenhou-kita-conflict',
  'tenhou-meld-conflict',
  'tenhou-riichi-conflict',
  'tenhou-rinshan-conflict',
  'tile-copy-limit',
  'tile-not-in-rule',
  'tsumo-has-discarder',
  'ura-exceeds-dora',
  'ura-indicator-limit',
  'ura-needs-riichi',
];

/** One value per key the catalogs read, so no message renders `undefined`. */
const SAMPLE_PARAMS: ValidationParams = {
  allowed: '2/4',
  count: 5,
  expected: 3,
  found: 4,
  from: 'east',
  honba: 1,
  index: 2,
  kamicha: 'north',
  kind: 'pon',
  kita: 1,
  max: 5,
  melds: 1,
  name: 'kazoeYakuman',
  rule: 'sanma',
  seat: 'north',
  size: 3,
  sticks: 1,
  tile: '0m',
  tiles: '234s',
  value: 3,
  wind: 'north',
};

describe('validation message catalog', () => {
  it('covers every code in the English and Chinese catalogs', () => {
    expect(Object.keys(VALIDATION_MESSAGES).toSorted()).toEqual(
      CODES.toSorted(),
    );
    expect(Object.keys(VALIDATION_MESSAGES_EN).toSorted()).toEqual(
      CODES.toSorted(),
    );
    expect(Object.keys(VALIDATION_MESSAGES_JA).toSorted()).toEqual(
      CODES.toSorted(),
    );
  });

  it('renders a localized message for every code', () => {
    for (const code of CODES) {
      const issue = createValidationIssue(code, SAMPLE_PARAMS);
      for (const locale of ['zh', 'ja'] as const) {
        const text = formatValidationIssue(issue, locale);
        expect(text).not.toBe('');
        expect(text).not.toContain('undefined');
        expect(text).not.toBe(issue.message);
      }
    }
  });

  it('keeps the code and parameters on the issue it builds', () => {
    expect(createValidationIssue('hand-size', { found: 11, melds: 0 })).toEqual(
      {
        code: 'hand-size',
        message:
          'A winning hand has 14 tiles (a kan counts three), found 11 with 0 melds.',
        params: { found: 11, melds: 0 },
      },
    );
  });

  it('labels a meld with its localized kind instead of the raw id', () => {
    const issue = createValidationIssue('meld-not-identical', {
      kind: 'pon',
      tiles: '1z2z3z',
    });
    expect(formatValidationIssue(issue, 'zh')).toBe('碰 1z2z3z 不是相同的牌');
    expect(formatValidationIssue(issue, 'ja')).toBe(
      'ポン 1z2z3z は同じ牌ではありません',
    );
  });

  it('explains that chankan cannot hold the winning tile', () => {
    const issue = createValidationIssue('chankan-winning-tile-held', {
      tile: '0m',
    });
    expect(issue.message).toBe(
      "Chankan wins on the fourth copy of the tile in the opponent's kan; the hand cannot hold 0m.",
    );
    expect(formatValidationIssue(issue, 'zh')).toBe(
      '抢杠只能和对手杠的第 4 张，手牌不能持有 0m',
    );
    expect(formatValidationIssue(issue, 'ja')).toBe(
      '槍槓の和了牌は相手の槓の 4 枚目なので、手牌に 0m は持てません',
    );
  });

  it('names a rule switch with a readable label', () => {
    const issue = createValidationIssue('rule-switch-not-allowed', {
      allowed: '20/30',
      name: 'openPinfuMinimumFu',
      value: '25',
    });
    expect(formatValidationIssue(issue, 'zh')).toBe(
      '规则开关 副露平和最低符数 只能取 20/30，当前 25',
    );
    expect(formatValidationIssue(issue, 'ja')).toBe(
      'ルールスイッチ 副露平和の最低符 は 20/30 のいずれかです。現在 25',
    );
  });
});

describe('localizeEngineError', () => {
  it('translates the engine errors a calculated hand can reach', () => {
    expect(
      localizeEngineError(
        'Hand has no yaku, so it is not a winning hand. Dora alone cannot win.',
        'zh',
      ),
    ).toBe('手牌没有役，不算和了');
    expect(
      localizeEngineError(
        'Hand has no yaku, so it is not a winning hand. Dora alone cannot win.',
        'ja',
      ),
    ).toBe('役がないため和了になりません');
    expect(
      localizeEngineError(
        'Tiles do not form a winning hand: no valid grouping completes with the winning tile.',
        'zh',
      ),
    ).toBe('手牌不成和了形，检查张数与组合');
    expect(
      localizeEngineError('Number of tiles is incorrect. Found 13.', 'ja'),
    ).toBe('和了形になっていません。枚数と組み合わせを確認してください');
  });

  it('leaves an unknown engine message as it is', () => {
    expect(localizeEngineError('Unexpected engine failure', 'zh')).toBe(
      'Unexpected engine failure',
    );
  });
});
