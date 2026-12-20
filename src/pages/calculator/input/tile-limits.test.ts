import { describe, expect, it } from 'vitest';

import { COMPLETE_HAND, sampleHand } from './hand-fixtures';
import { inputTiles } from './hand-state';
import {
  appendBlockReason,
  appendIndicators,
  canAddTile,
  canSetIndicator,
  indicatorBlockReason,
  indicatorSlotTiles,
} from './tile-limits';

describe('physical tile limits', () => {
  it('counts ura indicators as copies even without riichi', () => {
    const ura = {
      ...sampleHand(['1m', '1m', '1m']),
      uraIndicators: ['1m' as const],
    };

    expect(ura.riichi).toBe(false);
    expect(inputTiles(ura).filter(tile => tile === '1m')).toHaveLength(4);
    expect(canAddTile(ura, '1m')).toBe(false);
    expect(canSetIndicator(ura, 'ura', 0, '9p')).toBe(true);
    expect(canSetIndicator(ura, 'dora', 0, '1m')).toBe(false);
    expect(
      canSetIndicator(sampleHand(['1m', '1m', '1m']), 'ura', 0, '1m'),
    ).toBe(true);
  });

  it('keeps red fives unique across the hand and ura indicators', () => {
    const redInHand = sampleHand(['0m']);

    expect(redInHand.riichi).toBe(false);
    expect(canSetIndicator(redInHand, 'ura', 0, '0m')).toBe(false);
    expect(canSetIndicator(redInHand, 'dora', 0, '0m')).toBe(false);
    expect(canSetIndicator(sampleHand(['5m']), 'ura', 0, '0m')).toBe(true);
  });
});

describe('block reasons', () => {
  it('names the rule, red-five, copy and hand limits', () => {
    expect(appendBlockReason(sampleHand([], 'sanma'), '5m')).toBe('rule');
    expect(appendBlockReason(sampleHand(['0m']), '0m')).toBe('red-five');
    expect(appendBlockReason(sampleHand(['5s', '5s', '5s', '5s']), '5s')).toBe(
      'copy-limit',
    );
    expect(appendBlockReason(sampleHand([]), '1m')).toBeUndefined();
  });

  it('keeps the pending-kan tile allowance', () => {
    const complete = sampleHand(COMPLETE_HAND);
    expect(appendBlockReason(complete, '9s')).toBeUndefined();

    const pending = sampleHand([...COMPLETE_HAND, '9s']);
    expect(appendBlockReason(pending, '1s')).toBe('hand-limit');
  });
});

describe('indicator writes', () => {
  it('reports why a face cannot fill a slot', () => {
    const four = {
      ...sampleHand(['1m', '1m', '1m']),
      doraIndicators: ['1m' as const],
    };

    expect(indicatorBlockReason(four, 'dora', 1, '1m')).toBe('copy-limit');
    expect(indicatorBlockReason(sampleHand(['0m']), 'dora', 0, '0m')).toBe(
      'red-five',
    );
    expect(indicatorBlockReason(sampleHand([]), 'dora', 1, '9p')).toBe('slot');
  });

  it('applies a multi-pick write sequentially and reports the accepted count', () => {
    const input = {
      ...sampleHand(['1m', '1m', '1m', '2m', '2m', '2m']),
      doraIndicators: ['2m' as const],
    };

    const written = appendIndicators(input, 'dora', 1, ['1m', '2m', '3m']);

    expect(written.accepted).toBe(2);
    expect(indicatorSlotTiles(written.next, 'dora')).toEqual([
      '2m',
      '1m',
      '3m',
    ]);
    expect(indicatorSlotTiles(input, 'dora')).toEqual(['2m']);
  });
});
