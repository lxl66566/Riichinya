/**
 * Round progression helpers. The table stores its current dealer, round wind,
 * hand number and honba explicitly; the quick actions only propose the next
 * values and never touch recorded entries.
 */
import type { Direction } from '../../core/types';
import { seatLabel } from '../../i18n/terms';
import {
  dealerSeatIndex,
  RULE_PLAYER_COUNT,
  type Session,
  type SessionStatePatch,
} from '../../store/sessions';

export type RoundAdvance = 'renchan' | 'rotate';

/** Next round state after a hand: renchan keeps the dealer and adds a honba. */
export function nextRoundState(
  session: Session,
  advance: RoundAdvance,
): SessionStatePatch {
  if (advance === 'renchan') {
    return { honba: session.honba + 1 };
  }
  const dealerIndex = dealerSeatIndex(session);
  const nextDealer =
    session.players[(dealerIndex + 1) % session.players.length] ??
    session.players[0];
  const nextNumber = session.roundNumber + 1;
  if (nextNumber > RULE_PLAYER_COUNT[session.rule]) {
    return {
      dealerPlayerId: nextDealer?.id ?? session.dealerPlayerId,
      honba: 0,
      roundNumber: 1,
      roundWind: nextWind(session.roundWind),
    };
  }
  return {
    dealerPlayerId: nextDealer?.id ?? session.dealerPlayerId,
    honba: 0,
    roundNumber: nextNumber,
  };
}

/** Round marker stored in records, e.g. `東1局`. */
export function roundLabelText(session: Session): string {
  return `${seatLabel(session.roundWind, 'ja')}${String(session.roundNumber)}局`;
}

function nextWind(wind: Direction): Direction {
  switch (wind) {
    case 'east':
      return 'south';
    case 'south':
      return 'west';
    default:
      return wind;
  }
}
