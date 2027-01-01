/**
 * Quick-draw arithmetic: the tenpai declarations of an exhaustive draw map
 * onto the standard 3000-point split, so the dialog only picks tenpai players
 * and previews per-player deltas. The pot stays untouched; the store keeps a
 * draw's `potDelta` at zero and the sticks carry into the next hand.
 */

/** Points the noten players collectively pay the tenpai side. */
export const NOTEN_PENALTY_TOTAL = 3000;

export interface DrawSplitInput {
  playerCount: number;
  /** Seat indexes declaring tenpai; every other seat is noten. */
  tenpaiSeats: readonly number[];
}

/**
 * Seat-indexed deltas of the noten split: every tenpai seat receives
 * `3000 / tenpaiCount` and every noten seat pays `3000 / notenCount`. A table
 * where everybody or nobody is tenpai settles at zero.
 */
export function drawSplitDeltas(input: DrawSplitInput): number[] {
  const { playerCount, tenpaiSeats } = input;
  if (!Number.isInteger(playerCount) || playerCount < 2) {
    throw new RangeError(`playerCount out of range: ${String(playerCount)}`);
  }
  const seats = [...tenpaiSeats];
  if (
    seats.some(
      seat => !Number.isInteger(seat) || seat < 0 || seat >= playerCount,
    ) ||
    new Set(seats).size !== seats.length
  ) {
    throw new RangeError(`tenpaiSeats invalid: ${seats.join(', ')}`);
  }
  const tenpaiCount = seats.length;
  // With no noten seat to pay, the split collapses to zero whatever the count.
  if (tenpaiCount === 0 || tenpaiCount === playerCount) {
    return Array.from({ length: playerCount }, () => 0);
  }
  const gains = evenShare(NOTEN_PENALTY_TOTAL, tenpaiCount);
  const losses = evenShare(NOTEN_PENALTY_TOTAL, playerCount - tenpaiCount);
  return Array.from({ length: playerCount }, (_, seat) =>
    seats.includes(seat) ? gains : 0 - losses,
  );
}

/** Equal integer share per seat; 3000 splits evenly across 2-4 seat tables. */
function evenShare(total: number, count: number): number {
  if (count === 0) {
    return 0;
  }
  const share = total / count;
  if (!Number.isInteger(share)) {
    throw new RangeError(
      `${String(total)} does not split evenly across ${String(count)} seats`,
    );
  }
  return share;
}
