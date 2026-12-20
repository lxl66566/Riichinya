import { describe, expect, it } from 'vitest';

import { COMPLETE_HAND, sampleHand } from './hand-fixtures';
import { type HandState, clearHandInput } from './hand-state';
import { makeMeld } from './melds';
import { canSetIndicator } from './tile-limits';
import { validateHandInput, visibleHandIssues } from './validate';

describe('validateHandInput', () => {
  it('accepts a complete closed hand with a ron caller', () => {
    expect(validateHandInput(sampleHand(COMPLETE_HAND), 'zh')).toEqual([]);
  });

  it('reports missing tiles, wrong callers and illegal flags', () => {
    const issues = validateHandInput(sampleHand(['1m', '2m']), 'zh');
    expect(issues.some(issue => issue.level === 'error')).toBe(true);
    // The UI renders `message`, so it has to be the Chinese catalog text.
    expect(issues[0]?.message).toBe(
      '和了需要 14 张牌（杠按 3 张计），当前 2 张，副露 0 组',
    );

    const noCaller = { ...sampleHand(COMPLETE_HAND), from: undefined };
    expect(
      validateHandInput(noCaller, 'zh').map(issue => issue.code),
    ).toContain('ron-needs-discarder');

    const tsumoWithCaller = {
      ...sampleHand(COMPLETE_HAND),
      winMethod: 'tsumo' as const,
    };
    expect(
      validateHandInput(tsumoWithCaller, 'zh').map(issue => issue.code),
    ).toContain('tsumo-has-discarder');

    const bothFlags = {
      ...sampleHand(COMPLETE_HAND),
      haitei: true,
      houtei: true,
      rinshan: true,
    };
    expect(validateHandInput(bothFlags, 'zh').length).toBeGreaterThan(0);
  });

  it('rejects illegal solidified chi callers', () => {
    const input = sampleHand([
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
    ]);
    const made = makeMeld(input, 'chi', [0, 1, 2]);
    const meld = made.melds[0];
    expect(meld).toBeDefined();
    const illegal: HandState = {
      ...made,
      melds: meld === undefined ? [] : [{ ...meld, from: 'south' }],
    };
    expect(validateHandInput(illegal, 'zh').map(issue => issue.code)).toContain(
      'chi-wrong-caller',
    );
  });

  it('hides errors on an empty draft while keeping warnings', () => {
    const draft = sampleHand([]);
    const issues = validateHandInput(draft, 'zh');

    expect(issues.some(issue => issue.level === 'error')).toBe(true);
    expect(visibleHandIssues(draft, issues)).toEqual([]);

    const partial = sampleHand(['1m']);
    const partialIssues = validateHandInput(partial, 'zh');
    expect(visibleHandIssues(partial, partialIssues)).toEqual(partialIssues);
  });

  it('limits dora indicators and clears the hand', () => {
    const input = sampleHand(['1m']);
    expect(canSetIndicator(input, 'dora', 0, '9p')).toBe(true);
    expect(canSetIndicator(input, 'ura', 5, '9p')).toBe(false);
    expect(clearHandInput(input).closedTiles).toHaveLength(0);
  });
});
