/** Limit labels and the colour ramp shared with the reference score table. */
import type { LimitId } from '../../../core/types';
import type { Locale } from '../../../i18n/locale';
import { limitLabel as termLimitLabel } from '../../../i18n/terms';

/** Colour ramp tier; every score at or above a threshold uses that tier. */
export type LimitTone =
  | 'baiman'
  | 'double-yakuman'
  | 'haneman'
  | 'mangan'
  | 'plain'
  | 'sanbaiman'
  | 'yakuman';

/** Label of a limit tier; `undefined` for an ordinary hand. */
export function limitLabel(
  limit: LimitId | undefined,
  locale: Locale,
): string | undefined {
  return limit === undefined ? undefined : termLimitLabel(limit, locale);
}

/** Ramp tier of a base-point value, used by the result badge and the 点数表. */
export function limitTone(basicPoints: number): LimitTone {
  if (basicPoints >= 16000) {
    return 'double-yakuman';
  }
  if (basicPoints >= 8000) {
    return 'yakuman';
  }
  if (basicPoints >= 6000) {
    return 'sanbaiman';
  }
  if (basicPoints >= 4000) {
    return 'baiman';
  }
  if (basicPoints >= 3000) {
    return 'haneman';
  }
  if (basicPoints >= 2000) {
    return 'mangan';
  }
  return 'plain';
}

/** Token class of a score cell, shared by the reference page and results. */
export function limitToneClass(basicPoints: number): string {
  return `ui-limit--${limitTone(basicPoints)}`;
}
