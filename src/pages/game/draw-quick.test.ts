import { describe, expect, it } from 'vitest';

import { NOTEN_PENALTY_TOTAL, drawSplitDeltas } from './draw-quick';

describe('draw split deltas', () => {
  it('settles at zero when nobody or everybody is tenpai', () => {
    const nobody = drawSplitDeltas({ playerCount: 4, tenpaiSeats: [] });
    const everybody = drawSplitDeltas({
      playerCount: 4,
      tenpaiSeats: [0, 1, 2, 3],
    });

    expect(nobody).toEqual([0, 0, 0, 0]);
    expect(everybody).toEqual([0, 0, 0, 0]);
  });

  it('takes 3000 from three noten seats for one tenpai seat', () => {
    const deltas = drawSplitDeltas({ playerCount: 4, tenpaiSeats: [1] });

    expect(deltas).toEqual([-1000, NOTEN_PENALTY_TOTAL, -1000, -1000]);
    expect(deltas.reduce((sum, delta) => sum + delta, 0)).toBe(0);
  });

  it('splits 3000 evenly for two and three tenpai seats', () => {
    expect(drawSplitDeltas({ playerCount: 4, tenpaiSeats: [0, 2] })).toEqual([
      1500, -1500, 1500, -1500,
    ]);
    expect(drawSplitDeltas({ playerCount: 4, tenpaiSeats: [0, 1, 2] })).toEqual(
      [1000, 1000, 1000, -3000],
    );
  });

  it('uses the three-seat table of sanma', () => {
    expect(drawSplitDeltas({ playerCount: 3, tenpaiSeats: [2] })).toEqual([
      -1500, -1500, 3000,
    ]);
    expect(drawSplitDeltas({ playerCount: 3, tenpaiSeats: [0, 1] })).toEqual([
      1500, 1500, -3000,
    ]);
  });

  it('rejects out-of-range or repeated seats', () => {
    expect(() => drawSplitDeltas({ playerCount: 4, tenpaiSeats: [4] })).toThrow(
      RangeError,
    );
    expect(() =>
      drawSplitDeltas({ playerCount: 4, tenpaiSeats: [1, 1] }),
    ).toThrow(RangeError);
    expect(() => drawSplitDeltas({ playerCount: 1, tenpaiSeats: [] })).toThrow(
      RangeError,
    );
  });
});
