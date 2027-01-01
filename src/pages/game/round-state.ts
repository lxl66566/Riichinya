import { WIND_CYCLE_WINDS } from '../../core/rules';
/**
 * Round progression helpers. The table stores its current dealer, round wind,
 * hand number, honba and wind cycle explicitly; the quick actions only propose
 * the next values and never touch recorded entries.
 */
import { seatLabel } from '../../i18n/terms';
import {
  dealerSeatIndex,
  MAX_HONBA,
  RULE_PLAYER_COUNT,
  type Session,
  type SessionStatePatch,
} from '../../store/sessions';

export type RoundAdvance = 'renchan' | 'rotate';

/**
 * Round patch after recording one hand with a known winner: a dealer win
 * repeats the hand (renchan, honba + 1 capped at MAX_HONBA), and any other
 * winner rotates the dealer through `nextRoundState`. Editing an existing entry
 * and manual entries without winner roles leave round state unchanged; deleting
 * entries never rolls it back.
 */
export function advanceRoundForHand(
  session: Session,
  winnerPlayerId: string | undefined,
): SessionStatePatch | undefined {
  return advanceRoundForWinners(
    session,
    winnerPlayerId === undefined ? [] : [winnerPlayerId],
  );
}

/**
 * Round patch after recording one hand with several winners (a multi-ron): any
 * winner sitting as dealer repeats the hand (renchan), otherwise the dealer
 * rotates once through `nextRoundState`. The pot and honba already went to the
 * winner nearest the discarder, so the hand advances one step as a whole.
 */
export function advanceRoundForWinners(
  session: Session,
  winnerPlayerIds: readonly string[],
): SessionStatePatch | undefined {
  if (winnerPlayerIds.length === 0) {
    return undefined;
  }
  const renchan = winnerPlayerIds.some(
    playerId => playerId === session.dealerPlayerId,
  );
  return nextRoundState(session, renchan ? 'renchan' : 'rotate');
}

/**
 * Round patch after recording a quick draw: the dealer repeats the hand when
 * tenpai (renchan) and moves on when not, and the honba always carries over.
 */
export function drawRoundPatch(
  session: Session,
  dealerTenpai: boolean,
): SessionStatePatch {
  // An exhaustive draw always carries one more honba into the next hand,
  // whether the dealer repeats (tenpai) or moves on (noten).
  const base = nextRoundState(session, dealerTenpai ? 'renchan' : 'rotate');
  return { ...base, honba: Math.min(session.honba + 1, MAX_HONBA) };
}

/** Next round state after a hand: renchan keeps the dealer and adds a honba. */
export function nextRoundState(
  session: Session,
  advance: RoundAdvance,
): SessionStatePatch {
  if (advance === 'renchan') {
    // Honba stops at the bound the round dialog and store validation accept.
    return { honba: Math.min(session.honba + 1, MAX_HONBA) };
  }
  const dealerIndex = dealerSeatIndex(session);
  const nextDealer =
    session.players[(dealerIndex + 1) % session.players.length] ??
    session.players[0];
  const nextNumber = session.roundNumber + 1;
  if (nextNumber > RULE_PLAYER_COUNT[session.rule]) {
    // The wind cycle wraps: the last hand of the cycle flows back into its
    // first wind instead of stopping.
    const winds = WIND_CYCLE_WINDS[session.windCycle];
    const index = winds.indexOf(session.roundWind);
    const nextWind = winds[(index + 1) % winds.length] ?? session.roundWind;
    const base = {
      dealerPlayerId: nextDealer?.id ?? session.dealerPlayerId,
      honba: 0,
      roundNumber: 1,
    };
    return nextWind === session.roundWind
      ? base
      : { ...base, roundWind: nextWind };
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
