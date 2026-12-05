/** Validation problems in the language of the UI. */
import {
  VALIDATION_MESSAGES,
  type HandValidationIssue,
} from '../core/validation-messages';
import type { Locale } from './locale';
import { VALIDATION_MESSAGES_JA } from './validation-ja';

/** Text of a reported problem, ready to render. */
export function formatValidationIssue(
  issue: HandValidationIssue,
  locale: Locale,
): string {
  const catalog =
    locale === 'ja' ? VALIDATION_MESSAGES_JA : VALIDATION_MESSAGES;
  return catalog[issue.code](issue.params ?? {});
}

/** Engine sentences the calculator can still reach, by locale. */
const ENGINE_ERRORS: Record<Locale, readonly (readonly [string, string])[]> = {
  ja: [
    ['Hand has no yaku', '役がないため和了になりません'],
    [
      'Number of tiles is incorrect',
      '和了形になっていません。枚数と組み合わせを確認してください',
    ],
    [
      'Tiles do not form a winning hand',
      '和了形になっていません。枚数と組み合わせを確認してください',
    ],
  ],
  zh: [
    ['Hand has no yaku', '手牌没有役，不算和了'],
    ['Number of tiles is incorrect', '手牌不成和了形，检查张数与组合'],
    ['Tiles do not form a winning hand', '手牌不成和了形，检查张数与组合'],
  ],
};

/**
 * `riichi-score` reports its own problems as English sentences. The calculator
 * shows the ones a hand can reach in the current language; anything else stays
 * verbatim so an unexpected engine message is still readable in the UI.
 */
export function localizeEngineError(message: string, locale: Locale): string {
  const hit = ENGINE_ERRORS[locale].find(([prefix]) =>
    message.startsWith(prefix),
  );
  return hit?.[1] ?? message;
}
