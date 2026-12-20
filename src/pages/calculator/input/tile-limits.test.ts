import { describe, expect, it } from 'vitest';

import { sampleHand } from './hand-fixtures';
import { inputTiles } from './hand-state';
import { canAddTile, canSetIndicator } from './tile-limits';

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
