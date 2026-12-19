/**
 * Calculator situation defaults derived from the active session: its round
 * wind, honba and the whole riichi sticks currently in the pot. The values are
 * only defaults; every field stays editable in the situation panel.
 */
import {
  type Session,
  RIICHI_STICK_VALUE,
  sessionPot,
} from '../../../store/sessions';
import type { SituationPatch } from './situation';

export function sessionSituationPatch(session: Session): SituationPatch {
  const pot = Math.max(0, sessionPot(session));
  return {
    honba: session.honba,
    riichiSticks: Math.floor(pot / RIICHI_STICK_VALUE),
    roundWind: session.roundWind,
  };
}
