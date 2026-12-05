/** Limit labels and the colour ramp shared with the reference score table. */
import { TIER_LABELS } from '../../../core/score-table';
import type { LimitId } from '../../../core/types';

const LIMIT_LABELS: Record<LimitId, string> = {
  baiman: TIER_LABELS.baiman,
  'double-yakuman': TIER_LABELS['double-yakuman'],
  haneman: TIER_LABELS.haneman,
  mangan: TIER_LABELS.mangan,
  'quadruple-yakuman': '四倍役满',
  sanbaiman: TIER_LABELS.sanbaiman,
  'triple-yakuman': '三倍役满',
  yakuman: TIER_LABELS.yakuman,
};

/** Label of a limit tier; `undefined` for an ordinary hand. */
export function limitLabel(limit: LimitId | undefined): string | undefined {
  return limit === undefined ? undefined : LIMIT_LABELS[limit];
}

/**
 * Cell colour by base points, mirroring `toneClass` on the reference page so a
 * result badge and the matching score-table cell never disagree.
 */
export function limitToneClass(basicPoints: number): string {
  if (basicPoints >= 8000) {
    return 'bg-purple-100 text-purple-900';
  }
  if (basicPoints >= 6000) {
    return 'bg-red-100 text-red-900';
  }
  if (basicPoints >= 4000) {
    return 'bg-orange-100 text-orange-900';
  }
  if (basicPoints >= 3000) {
    return 'bg-green-100 text-green-900';
  }
  if (basicPoints >= 2000) {
    return 'bg-blue-100 text-blue-900';
  }
  return 'bg-white text-neutral-800';
}
