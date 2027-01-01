/**
 * Seat geometry for the fullscreen table. Seats and the 三麻 empty seat live
 * on four fixed cycle slots; a quarter-turn rotation moves every slot to the
 * next screen edge together, and the empty slot decides which edge has no
 * seat while the rest keep their turn order.
 */
import { type SeatRelation } from '../../i18n/terms';

/** Relation one seat reads a diff under, in reading order. */
export type DiffRelation = Exclude<SeatRelation, 'self'>;

/** Screen sides, in counterclockwise turn order. */
export type SeatPosition = 'bottom' | 'left' | 'right' | 'top';

export const TURN_ORDER: readonly SeatPosition[] = [
  'bottom',
  'right',
  'top',
  'left',
];

// Static values feed the uno extractor, which scans JSX only, so this file
// needs an explicit include for the icon names below.
// @unocss-include
export const RELATION_ARROW: Record<DiffRelation, string> = {
  kamicha: 'i-lucide-arrow-left',
  opposite: 'i-lucide-arrow-up',
  shimocha: 'i-lucide-arrow-right',
};

/** Entry order on a panel: kamicha, opposite, shimocha, left to right. */
export const RELATION_ORDER: Record<DiffRelation, number> = {
  kamicha: 0,
  opposite: 1,
  shimocha: 2,
};

/** Cycle slot of each seat on a table without an empty slot. */
const SLOTS_WITH_ALL_SEATS: ReadonlyMap<number, readonly number[]> = new Map([
  [2, [0, 2]],
  [4, [0, 1, 2, 3]],
]);

/**
 * Screen side of the 三麻 empty seat after `rotation` quarter turns; tables
 * without an empty seat have none.
 */
export function emptySeatPosition(
  playerCount: number,
  rotation: number,
  emptySlot: number,
): SeatPosition | undefined {
  if (playerCount !== 3) {
    return undefined;
  }
  return turnPosition(emptySlot + rotation);
}

/** Next empty slot along the turn order, moving the empty edge one step on. */
export function nextEmptySlot(emptySlot: number): number {
  return (emptySlot + 1) % TURN_ORDER.length;
}

/**
 * How `otherSeat` reads from `seat`: the seat after it is the shimocha on its
 * right, the seat before it is the kamicha on its left, and a four-seat table
 * also has the opposite seat across.
 */
export function relationBetween(
  playerCount: number,
  seat: number,
  otherSeat: number,
): DiffRelation {
  const offset = (otherSeat - seat + playerCount) % playerCount;
  if (playerCount === 2) {
    return 'opposite';
  }
  if (offset === 1) {
    return 'shimocha';
  }
  if (offset === playerCount - 1) {
    return 'kamicha';
  }
  return 'opposite';
}

/**
 * Screen side of a seat after `rotation` quarter turns. Seats fill the slots
 * that the empty seat leaves free, so the gap can sit between any pair of
 * neighbours while the turn order stays intact.
 */
export function seatPosition(
  playerCount: number,
  seat: number,
  rotation: number,
  emptySlot: number,
): SeatPosition {
  const base = SLOTS_WITH_ALL_SEATS.get(playerCount)?.[seat];
  const slot =
    base ??
    [0, 1, 2, 3].filter(candidate => candidate !== emptySlot)[seat] ??
    0;
  return turnPosition(slot + rotation);
}

function turnPosition(slot: number): SeatPosition {
  const index =
    ((slot % TURN_ORDER.length) + TURN_ORDER.length) % TURN_ORDER.length;
  return TURN_ORDER[index] ?? 'bottom';
}
