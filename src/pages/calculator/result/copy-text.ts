/** Plain-text summary copied from the result card. */
import type { HandInput, ScoreInterpretation } from '../../../core/types';
import { YAKU_META } from '../../../core/yaku-catalog';
import { doraChips, fuEntryText, METHOD_LABELS, yakuBadge } from './labels';
import { limitLabel } from './limit';
import { paymentText } from './payment-text';

export interface CopyTextInput {
  hand: HandInput;
  interpretation: ScoreInterpretation;
}

export function copyText(input: CopyTextInput): string {
  const { hand, interpretation } = input;
  const payment = paymentText({
    basicPoints: interpretation.basicPoints,
    honba: hand.honba,
    payment: interpretation.payment,
    riichiSticks: hand.riichiSticks,
    rule: hand.rule,
    seatWind: hand.seatWind,
    winMethod: hand.winMethod,
  });
  const lines: string[] = [];
  const limit = limitLabel(interpretation.limit);
  if (limit !== undefined) {
    lines.push(limit);
  }
  lines.push(`${METHOD_LABELS[hand.winMethod]} ${payment.amount}点`);
  const notes = [payment.honba, payment.sticks].filter(
    (note): note is string => note !== undefined,
  );
  if (notes.length > 0) {
    lines.push(notes.join(' '));
  }
  lines.push(`受取 ${String(payment.totalReceipt)}点`);
  const yaku = interpretation.yaku
    .map(hit => `${YAKU_META[hit.name].ja} ${yakuBadge(hit).han}`)
    .join(' / ');
  lines.push(`役: ${yaku === '' ? '无役' : yaku}`);
  lines.push(
    `符: ${String(interpretation.fu)}符 (原始 ${String(interpretation.rawFu)}符)`,
  );
  for (const entry of fuEntryText(interpretation)) {
    lines.push(`  ${entry.label} ${entry.value}`);
  }
  lines.push(
    `宝牌: ${doraChips(interpretation.dora)
      .map(chip => `${chip.label}${String(chip.count)}`)
      .join(' ')}`,
  );
  return lines.join('\n');
}
