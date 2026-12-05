/**
 * Validation for the calculator's hand input. The physical rules belong to the
 * scoring engine (`validateHandInput` in `src/core/scoring.ts`), so this module
 * only splits its result into the levels the input panel renders.
 */
import { validateHandInput as validateCoreHandInput } from '../../../core/scoring';
import type { HandInput } from '../../../core/types';

export interface HandIssue {
  level: HandIssueLevel;
  message: string;
}

export type HandIssueLevel = 'error' | 'warning';

/** Issues blocking the calculate button plus non-blocking hints. */
export function validateHandInput(input: HandInput): HandIssue[] {
  const { errors, warnings } = validateCoreHandInput(input);
  return [
    ...errors.map(message => ({ level: 'error' as const, message })),
    ...warnings.map(message => ({ level: 'warning' as const, message })),
  ];
}
