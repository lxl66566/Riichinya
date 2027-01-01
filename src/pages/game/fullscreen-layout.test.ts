import { describe, expect, it } from 'vitest';

import {
  emptySeatPosition,
  nextEmptySlot,
  relationBetween,
  seatPosition,
  TURN_ORDER,
  type SeatPosition,
} from './fullscreen-layout';

/** Positions must sit strictly along the turn order as a cyclic sequence. */
function expectInTurnOrder(positions: readonly SeatPosition[]): void {
  const start = TURN_ORDER.indexOf(positions[0] ?? 'bottom');
  const offsets = positions.map(
    position =>
      (TURN_ORDER.indexOf(position) - start + TURN_ORDER.length) %
      TURN_ORDER.length,
  );
  expect(offsets).toEqual([...offsets].toSorted((a, b) => a - b));
  expect(new Set(offsets).size).toBe(offsets.length);
}

describe('fullscreen layout', () => {
  it('places a full table one seat per edge in turn order', () => {
    const positions = [0, 1, 2, 3].map(seat => seatPosition(4, seat, 0, 2));
    expect(positions).toEqual(['bottom', 'right', 'top', 'left']);
    expectInTurnOrder(positions);
  });

  it('rotates every seat one edge per quarter turn', () => {
    expect([0, 1, 2, 3].map(seat => seatPosition(4, seat, 1, 2))).toEqual([
      'right',
      'top',
      'left',
      'bottom',
    ]);
    expect([0, 1].map(seat => seatPosition(2, seat, 2, 0))).toEqual([
      'top',
      'bottom',
    ]);
  });

  it('keeps the default 三麻 gap opposite the dealer', () => {
    expect([0, 1, 2].map(seat => seatPosition(3, seat, 0, 2))).toEqual([
      'bottom',
      'right',
      'left',
    ]);
    expect(emptySeatPosition(3, 0, 2)).toBe('top');
  });

  it('walks the empty edge along the turn order without breaking seats', () => {
    let emptySlot = 2;
    for (let step = 0; step < 4; step += 1) {
      emptySlot = nextEmptySlot(emptySlot);
      const positions = [0, 1, 2].map(seat =>
        seatPosition(3, seat, 0, emptySlot),
      );
      expectInTurnOrder(positions);
    }
    expect(emptySlot).toBe(2);
  });

  it('moves only the seat the empty edge passes', () => {
    // Default: east bottom, south right, west left, north empty on top.
    expect(nextEmptySlot(2)).toBe(3);
    expect([0, 1, 2].map(seat => seatPosition(3, seat, 0, 3))).toEqual([
      'bottom',
      'right',
      'top',
    ]);
    expect(emptySeatPosition(3, 0, 3)).toBe('left');
  });

  it('has no empty seat off 三麻', () => {
    expect(emptySeatPosition(2, 0, 2)).toBeUndefined();
    expect(emptySeatPosition(4, 0, 2)).toBeUndefined();
  });

  it('classifies seat relations for diffs', () => {
    expect(relationBetween(4, 0, 1)).toBe('shimocha');
    expect(relationBetween(4, 0, 2)).toBe('opposite');
    expect(relationBetween(4, 0, 3)).toBe('kamicha');
    expect(relationBetween(3, 0, 1)).toBe('shimocha');
    expect(relationBetween(3, 0, 2)).toBe('kamicha');
    expect(relationBetween(2, 0, 1)).toBe('opposite');
  });
});
