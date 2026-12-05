/**
 * Initial state of the create-session form. The rule comes from the settings
 * store, so the default rule the settings page advertises really reaches a new
 * table; the preset of that rule seeds the score fields once.
 */
import type { RuleKind } from '../../core/types';
import type { Messages } from '../../i18n/messages';
import { MAX_PLAYERS, RULE_PRESETS } from '../../store/sessions';

export interface SessionFormSeed extends SessionPresetFields {
  name: string;
  playerNames: string[];
}

/** Score fields of the form, as the text inputs hold them. */
export interface SessionPresetFields {
  returnScore: string;
  startScore: string;
  uma: string[];
}

/** Seeds a whole form: a numbered name, seat names and the preset of `rule`. */
export function seedSessionForm(
  rule: RuleKind,
  existingCount: number,
  t: Messages,
): SessionFormSeed {
  return {
    name: t.sessionDefaultName(existingCount + 1),
    playerNames: Array.from({ length: MAX_PLAYERS }, (_, seat) =>
      t.playerDefaultName(seat + 1),
    ),
    ...sessionPresetFields(rule),
  };
}

/** Text values of the 雀魂 preset of `rule`. */
export function sessionPresetFields(rule: RuleKind): SessionPresetFields {
  const preset = RULE_PRESETS[rule];
  return {
    returnScore: String(preset.returnScore),
    startScore: String(preset.startScore),
    uma: preset.uma.map(value => String(value)),
  };
}
