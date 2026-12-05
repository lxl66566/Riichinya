/**
 * Validation for the calculator's hand input. The physical rules belong to the
 * scoring engine (`validateHandInput` in `src/core/scoring.ts`), so this module
 * only splits its result into the levels the input panel renders and turns each
 * reported problem into the Chinese text the UI shows.
 */
import { validateHandInput as validateCoreHandInput } from '../../../core/scoring';
import type { HandInput } from '../../../core/types';
import {
  formatValidationIssue,
  type HandValidationIssue,
  type ValidationCode,
} from '../../../core/validation-messages';

export interface HandIssue {
  code: ValidationCode;
  level: HandIssueLevel;
  /** Chinese text ready to render. */
  message: string;
}

export type HandIssueLevel = 'error' | 'warning';

/** Issues blocking the calculate button plus non-blocking hints. */
export function validateHandInput(input: HandInput): HandIssue[] {
  const { errors, warnings } = validateCoreHandInput(input);
  return [
    ...errors.map(issue => toHandIssue('error', issue)),
    ...warnings.map(issue => toHandIssue('warning', issue)),
  ];
}

function toHandIssue(
  level: HandIssueLevel,
  issue: HandValidationIssue,
): HandIssue {
  return { code: issue.code, level, message: formatValidationIssue(issue) };
}
