/**
 * Seat order and seat relations for a rule. The discarder of a ron and the
 * caller of a call are all derived from the winner's seat here.
 */
import { seatsFor as seatsForRule } from '../../../core/rules';
import type { Direction, RuleKind } from '../../../core/types';
import type { SeatRelation } from '../../../i18n/terms';

/** Seats that can be the discarder for a ron, labelled from the winner's view. */
export function discarderSeats(seat: Direction, rule: RuleKind): Direction[] {
  const seats = seatsFor(rule);
  const index = seats.indexOf(seat);
  const offsets = rule === 'sanma' ? [1, -1] : [1, 2, -1];
  return offsets.map(
    offset => seats[(index + offset + seats.length) % seats.length] ?? seat,
  );
}

/** The seat that discarded before `seat`; chi may only come from it. */
export function kamichaOf(seat: Direction, rule: RuleKind): Direction {
  const seats = seatsFor(rule);
  const index = seats.indexOf(seat);
  return seats[(index - 1 + seats.length) % seats.length] ?? seat;
}

/** Angular distance from the winner to the discarder, as a seat relation. */
export function seatRelation(
  seat: Direction,
  from: Direction,
  rule: RuleKind,
): SeatRelation {
  const seats = seatsFor(rule);
  const offset =
    (seats.indexOf(from) - seats.indexOf(seat) + seats.length) % seats.length;
  if (offset === 1) {
    return 'shimocha';
  }
  if (offset === seats.length - 1) {
    return 'kamicha';
  }
  if (offset === 2) {
    return 'opposite';
  }
  return 'self';
}

/** Seats in turn order for the rule. */
export function seatsFor(rule: RuleKind): readonly Direction[] {
  return seatsForRule(rule);
}
