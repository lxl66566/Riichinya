/**
 * Score fields of the create-session form after switching the rule. Fields the
 * host has not touched keep following the preset of the new rule; any value
 * typed away from the previous preset survives the switch.
 */
import type { RuleKind } from '../../core/types';
import { sessionPresetFields, type SessionPresetFields } from './session-form';

export function switchRuleFields(
  current: SessionPresetFields,
  from: RuleKind,
  to: RuleKind,
): SessionPresetFields {
  const previous = sessionPresetFields(from);
  const preset = sessionPresetFields(to);
  return {
    returnScore:
      current.returnScore === previous.returnScore
        ? preset.returnScore
        : current.returnScore,
    startScore:
      current.startScore === previous.startScore
        ? preset.startScore
        : current.startScore,
    uma: preset.uma.map((value, rank) => {
      const typed = current.uma[rank];
      return typed === undefined || typed === previous.uma[rank]
        ? value
        : typed;
    }),
  };
}
