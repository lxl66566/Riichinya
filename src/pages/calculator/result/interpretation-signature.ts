/** Content signature of the readings, so a changed reading resets the choice. */
import type { ScoreInterpretation } from '../../../core/types';

/** Signature of the full ordered list; a new order is a new set of readings. */
export function interpretationChoice(
  interpretations: readonly ScoreInterpretation[],
): string {
  return interpretations.map(interpretationSignature).join('||');
}

export function interpretationSignature(
  interpretation: ScoreInterpretation,
): string {
  return [
    interpretation.han,
    interpretation.fu,
    interpretation.limit ?? '',
    interpretation.payment.totalReceipt,
    interpretation.waitType,
    ...interpretation.yaku.map(
      hit => `${hit.name}:${String(hit.han)}:${hit.limit ?? ''}`,
    ),
  ].join('|');
}
