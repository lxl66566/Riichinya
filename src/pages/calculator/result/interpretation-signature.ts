/** Displayed outcome signatures of readings, shared by selection and dedupe. */
import type { Payment, ScoreInterpretation } from '../../../core/types';

/**
 * Keeps the first reading of each displayed scoring outcome. A list ranked by
 * payout therefore keeps the highest-ranked reading when readings differ only
 * in tile grouping/order or wait annotation.
 */
export function dedupeInterpretations(
  interpretations: readonly ScoreInterpretation[],
): ScoreInterpretation[] {
  const seen = new Set<string>();
  const unique: ScoreInterpretation[] = [];
  for (const interpretation of interpretations) {
    const signature = interpretationSignature(interpretation);
    if (seen.has(signature)) {
      continue;
    }
    seen.add(signature);
    unique.push(interpretation);
  }
  return unique;
}

/** Signature of the full ordered list; a new order is a new set of readings. */
export function interpretationChoice(
  interpretations: readonly ScoreInterpretation[],
): string {
  return interpretations.map(interpretationSignature).join('||');
}

/**
 * Signature of the displayed scoring outcome: fu, han, limit, yaku list,
 * payment breakdown and dora. Tile grouping/order and wait annotations are
 * absent, so readings that differ only there share a signature.
 */
export function interpretationSignature(
  interpretation: ScoreInterpretation,
): string {
  const { payment } = interpretation;
  return [
    interpretation.han,
    interpretation.fu,
    interpretation.limit ?? '',
    paymentSignature(payment),
    doraSignature(interpretation),
    ...interpretation.yaku.map(
      hit => `${hit.name}:${String(hit.han)}:${hit.limit ?? ''}`,
    ),
  ].join('|');
}

function doraSignature(interpretation: ScoreInterpretation): string {
  const { dora } = interpretation;
  return [dora.aka, dora.dora, dora.kita, dora.total, dora.ura].join(',');
}

function paymentSignature(payment: Payment): string {
  const ron =
    payment.ron === undefined
      ? ''
      : `${payment.ron.from}:${String(payment.ron.amount)}`;
  const tsumo =
    payment.tsumo === undefined
      ? ''
      : `${String(payment.tsumo.fromDealer)}/${String(payment.tsumo.fromEachNonDealer)}`;
  return [
    payment.kind,
    payment.fromPlayers,
    payment.totalReceipt,
    payment.riichiStickBonus,
    ron,
    tsumo,
  ].join(',');
}
