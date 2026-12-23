/** Plain-text summary copied from the result card. */
import type { HandInput, ScoreInterpretation } from '../../../core/types';
import type { Locale } from '../../../i18n/locale';
import { messagesFor } from '../../../i18n/messages';
import { winMethodLabel, yakuName } from '../../../i18n/terms';
import { formatPoints } from '../../game/deltas';
import { doraChips, fuEntryText, yakuBadge } from './labels';
import { limitLabel } from './limit';
import { paymentText } from './payment-text';

export interface CopyTextInput {
  hand: HandInput;
  interpretation: ScoreInterpretation;
  locale: Locale;
}

export function copyText(input: CopyTextInput): string {
  const { hand, interpretation, locale } = input;
  const t = messagesFor(locale);
  const payment = paymentText({
    honba: hand.honba,
    locale,
    payment: interpretation.payment,
    riichiSticks: hand.riichiSticks,
    rule: hand.rule,
    seatWind: hand.seatWind,
    winMethod: hand.winMethod,
  });
  const lines: string[] = [];
  const limit = limitLabel(interpretation.limit, locale);
  if (limit !== undefined) {
    lines.push(limit);
  }
  lines.push(
    `${winMethodLabel(hand.winMethod, locale)} ${payment.amount}${t.pointUnit}`,
  );
  const notes = [payment.honba, payment.sticks].filter(
    (note): note is string => note !== undefined,
  );
  if (notes.length > 0) {
    lines.push(notes.join(' '));
  }
  // Grouped like the result card so copied receipts match the UI.
  lines.push(t.copyReceipt(formatPoints(payment.totalReceipt)));
  const yaku = interpretation.yaku
    .map(hit => `${yakuName(hit.name, locale)} ${yakuBadge(hit, locale).han}`)
    .join(' / ');
  lines.push(`${t.copyYaku}: ${yaku === '' ? t.copyNoYaku : yaku}`);
  lines.push(t.fuHan(interpretation.fu, interpretation.han));
  lines.push(t.copyFu(interpretation.fu, interpretation.rawFu));
  for (const entry of fuEntryText(interpretation, locale)) {
    lines.push(`  ${entry.label} ${entry.value}`);
  }
  lines.push(
    `${t.copyDora}: ${doraChips(interpretation.dora, locale, hand.rule)
      .map(chip => `${chip.label}${String(chip.count)}`)
      .join(' ')}`,
  );
  return lines.join('\n');
}
