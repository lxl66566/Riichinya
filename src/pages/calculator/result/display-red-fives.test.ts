import { describe, expect, it } from 'vitest';

import { scoreHand } from '../../../core/scoring';
import type { ScoreInterpretation, Tile } from '../../../core/types';
import { sampleHand } from '../input/hand-fixtures';
import { withDisplayRedFives } from './display-red-fives';

function displayedTiles(reading: ScoreInterpretation): Tile[] {
  return [
    ...(reading.groups?.flatMap(group => group.tiles) ?? []),
    ...(reading.pair?.tiles ?? []),
    ...(reading.tiles ?? []),
  ];
}

function firstReading(
  hand: ReturnType<typeof sampleHand>,
): ScoreInterpretation {
  const reading = scoreHand(hand).interpretations[0];
  if (reading === undefined) {
    throw new Error('expected a scored reading');
  }
  return reading;
}

describe('withDisplayRedFives', () => {
  it('renders the red five held in the input without touching the score', () => {
    const hand = sampleHand([
      '1m',
      '2m',
      '3m',
      '1p',
      '2p',
      '3p',
      '1s',
      '2s',
      '3s',
      '1z',
      '1z',
      '0p',
      '5p',
      '5p',
    ]);
    const reading = firstReading(hand);

    expect(displayedTiles(reading)).not.toContain('0p');
    const display = withDisplayRedFives(hand, reading);

    expect(displayedTiles(display)).toContain('0p');
    expect(displayedTiles(display)).toHaveLength(
      displayedTiles(reading).length,
    );
    expect(display.han).toBe(reading.han);
    expect(display.fu).toBe(reading.fu);
    expect(display.dora).toEqual(reading.dora);
    expect(reading.groups?.flatMap(group => group.tiles)).not.toContain('0p');
  });

  it('keeps the red winning tile in the displayed shape', () => {
    const hand = sampleHand([
      '1m',
      '2m',
      '3m',
      '1p',
      '2p',
      '3p',
      '1s',
      '2s',
      '3s',
      '1z',
      '1z',
      '5p',
      '5p',
      '0p',
    ]);
    const reading = firstReading(hand);
    const display = withDisplayRedFives(hand, reading);

    expect(hand.winningTile).toBe('0p');
    expect(displayedTiles(display).filter(tile => tile === '0p')).toHaveLength(
      1,
    );
    expect(displayedTiles(display)).toHaveLength(
      displayedTiles(reading).length,
    );
  });
});
