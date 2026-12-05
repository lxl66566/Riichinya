/**
 * Initial state of the create-session form. The rule comes from the settings
 * store, so the default rule the settings page advertises really reaches a new
 * table; the preset of that rule seeds the score fields once.
 */
import type { RuleKind } from '../../core/types';
import type { Messages } from '../../i18n/messages';
import {
  MAX_PLAYERS,
  RULE_PRESETS,
  type TableBalance,
} from '../../store/sessions';
import { parseIntegerInput } from './deltas';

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

/**
 * Settlement table of the current score fields; undefined while one of them is
 * not a whole number, so a live balance hint stays quiet during edits.
 */
export function parseSettlementFields(
  fields: SessionPresetFields,
  playerCount: number,
): TableBalance | undefined {
  const startScore = parseIntegerInput(fields.startScore);
  const returnScore = parseIntegerInput(fields.returnScore);
  if (startScore === undefined || returnScore === undefined) {
    return undefined;
  }
  const uma: number[] = [];
  for (const text of fields.uma.slice(0, playerCount)) {
    const value = parseIntegerInput(text);
    if (value === undefined) {
      return undefined;
    }
    uma.push(value);
  }
  return { playerCount, returnScore, startScore, uma };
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
