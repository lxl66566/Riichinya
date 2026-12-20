/**
 * Validation for the calculator's hand input. The physical rules belong to the
 * scoring engine (`validateHandInput` in `src/core/scoring.ts`), so this module
 * only splits its result into the levels the input panel renders and turns each
 * reported problem into the text of the current UI language.
 */
import { validateHandInput as validateCoreHandInput } from '../../../core/scoring';
import type { HandInput } from '../../../core/types';
import type {
  HandValidationIssue,
  ValidationCode,
} from '../../../core/validation-messages';
import type { Locale } from '../../../i18n/locale';
import { formatValidationIssue } from '../../../i18n/validation';
import { isInputEmpty } from './hand-state';

export interface HandIssue {
  code: ValidationCode;
  level: HandIssueLevel;
  /** Text ready to render, in the language of `locale`. */
  message: string;
}

export type HandIssueLevel = 'error' | 'warning';

/** Issues blocking the result plus non-blocking hints. */
export function validateHandInput(
  input: HandInput,
  locale: Locale,
): HandIssue[] {
  const { errors, warnings } = validateCoreHandInput(input);
  return [
    ...errors.map(issue => toHandIssue('error', issue, locale)),
    ...warnings.map(issue => toHandIssue('warning', issue, locale)),
  ];
}

/**
 * Issues the UI reports for a draft. An empty draft only shows warnings, so a
 * fresh or cleared hand never opens on the hand-size error.
 */
export function visibleHandIssues(
  input: HandInput,
  issues: readonly HandIssue[],
): HandIssue[] {
  return isInputEmpty(input)
    ? issues.filter(issue => issue.level === 'warning')
    : [...issues];
}

function toHandIssue(
  level: HandIssueLevel,
  issue: HandValidationIssue,
  locale: Locale,
): HandIssue {
  return {
    code: issue.code,
    level,
    message: formatValidationIssue(issue, locale),
  };
}
