/** Limit labels and the colour ramp shared with the reference score table. */
import {
  BAIMAN_BASE,
  HANEMAN_BASE,
  MANGAN_BASE,
  SANBAIMAN_BASE,
  YAKUMAN_BASE,
} from '../../../core/rules';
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
  if (basicPoints >= YAKUMAN_BASE * 2) {
    return 'double-yakuman';
  }
  if (basicPoints >= YAKUMAN_BASE) {
    return 'yakuman';
  }
  if (basicPoints >= SANBAIMAN_BASE) {
    return 'sanbaiman';
  }
  if (basicPoints >= BAIMAN_BASE) {
    return 'baiman';
  }
  if (basicPoints >= HANEMAN_BASE) {
    return 'haneman';
  }
  if (basicPoints >= MANGAN_BASE) {
    return 'mangan';
  }
  return 'plain';
}

/** Token class of a score cell, shared by the reference page and results. */
export function limitToneClass(basicPoints: number): string {
  return `ui-limit--${limitTone(basicPoints)}`;
}
