/** Hand fixtures shared by the input model tests. */
import type { Tile } from '../../../core/types';
import { defaultRuleOptions } from '../input-state';
import { appendTiles } from './hand-mutations';
import { createHandState, type HandState } from './hand-state';

/** 123p 567p 234s 789m + 東 pair; the fourteenth tile becomes the winning one. */
export const COMPLETE_HAND: readonly Tile[] = [
  '1m',
  '1m',
  '1m',
  '2m',
  '3m',
  '4m',
  '5m',
  '6m',
  '7m',
  '8m',
  '9m',
  '1p',
  '2p',
  '3p',
];

/** A fresh hand for `rule` with `tiles` appended through the palette path. */
export function sampleHand(
  tiles: readonly Tile[],
  rule: 'sanma' | 'yonma' = 'yonma',
): HandState {
  return appendTiles(createHandState(rule, defaultRuleOptions()), tiles);
}
