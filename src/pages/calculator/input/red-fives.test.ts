import { describe, expect, it } from 'vitest';

import { sampleHand } from './hand-fixtures';
import { appendTile } from './hand-mutations';
import {
  akaDoraCount,
  canToggleRedFive,
  canToggleRedSelection,
  toggleRedFive,
  toggleRedSelection,
} from './red-fives';

describe('red five toggles', () => {
  it('toggles a five between plain and red only when the copy exists', () => {
    const input = sampleHand(['5p', '1p']);
    const index = input.closedTiles.indexOf('5p');
    const red = toggleRedFive(input, { index, kind: 'closed' });

    expect(red.closedTiles).toContain('0p');
    expect(
      canToggleRedFive(sampleHand(['5p', '0p']), {
        index: sampleHand(['5p', '0p']).closedTiles.indexOf('5p'),
        kind: 'closed',
      }),
    ).toBe(false);
    expect(
      canToggleRedFive(sampleHand(['1z']), { index: 0, kind: 'closed' }),
    ).toBe(false);
    expect(akaDoraCount(red)).toBe(1);
    expect(akaDoraCount(input)).toBe(0);
    const back = toggleRedFive(red, {
      index: red.closedTiles.indexOf('0p'),
      kind: 'closed',
    });
    expect(back.closedTiles).toContain('5p');
    expect(akaDoraCount(back)).toBe(0);
    expect(sampleHand(['0p']).closedTiles).toHaveLength(1);
    expect(appendTile(sampleHand(['0p']), '0p').closedTiles).toHaveLength(1);
  });
});

describe('red five selection', () => {
  it('turns the picked fives red and back', () => {
    const input = sampleHand(['5p', '5p', '1p']);

    expect(canToggleRedSelection(input, [1, 2])).toBe(true);
    expect(canToggleRedSelection(input, [0])).toBe(false);

    // One red five exists per suit, so only the first pick flips.
    const red = toggleRedSelection(input, [1, 2]);
    expect(akaDoraCount(red)).toBe(1);

    const plain = toggleRedSelection(red, [1, 2]);
    expect(akaDoraCount(plain)).toBe(0);
    expect(plain.closedTiles).toEqual(input.closedTiles);
  });
});
