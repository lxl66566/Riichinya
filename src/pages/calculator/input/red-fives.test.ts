import { describe, expect, it } from 'vitest';

import { sampleHand } from './hand-fixtures';
import { appendTile } from './hand-mutations';
import type { TileRef } from './hand-state';
import {
  akaDoraCount,
  canToggleRedFive,
  canToggleRedSelection,
  toggleRedFive,
  toggleRedSelection,
} from './red-fives';

const closed = (index: number): TileRef => ({ index, kind: 'closed' });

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

    expect(canToggleRedSelection(input, [closed(1), closed(2)])).toBe(true);
    expect(canToggleRedSelection(input, [closed(0)])).toBe(false);

    // One red five exists per suit, so only the first pick flips.
    const red = toggleRedSelection(input, [closed(1), closed(2)]);
    expect(akaDoraCount(red)).toBe(1);

    const plain = toggleRedSelection(red, [closed(1), closed(2)]);
    expect(akaDoraCount(plain)).toBe(0);
    expect(plain.closedTiles).toEqual(input.closedTiles);
  });

  it('switches a five in the winning slot', () => {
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
      '4p',
      '6p',
      '5p',
    ]);
    const winning: TileRef = { kind: 'winning' };

    expect(input.winningTile).toBe('5p');
    expect(canToggleRedFive(input, winning)).toBe(true);
    expect(canToggleRedSelection(input, [winning])).toBe(true);

    const red = toggleRedSelection(input, [winning]);
    expect(red.winningTile).toBe('0p');
    expect(akaDoraCount(red)).toBe(1);

    const plain = toggleRedSelection(red, [winning]);
    expect(plain.winningTile).toBe('5p');
    expect(akaDoraCount(plain)).toBe(0);
  });
});
