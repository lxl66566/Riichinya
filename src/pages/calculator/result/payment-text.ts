/**
 * 雀魂-style announcement strings for a scored hand. Base payments exclude
 * honba; the annotations and the headline receipt include it.
 */
import { honbaBonus } from '../../../core/payments';
import type {
  Direction,
  Payment,
  RuleKind,
  WinMethod,
} from '../../../core/types';
import type { Locale } from '../../../i18n/locale';
import { messagesFor } from '../../../i18n/messages';
import { formatPoints } from '../../game/deltas';

export interface PaymentShare {
  /** Per-player amount including honba. */
  amount: number;
  count: number;
  kind: PaymentShareKind;
}

export type PaymentShareKind = 'dealer' | 'discarder' | 'each' | 'nonDealer';

export interface PaymentText {
  /** `8,000`, `4,000-2,000` (親-子) or `4,000オール` in Japanese. */
  amount: string;
  /** `本場2 +600` when honba is paid. */
  honba?: string;
  shares: PaymentShare[];
  /** `供託3 +3,000` when the winner collects riichi sticks. */
  sticks?: string;
  totalReceipt: number;
}

export interface PaymentTextInput {
  honba: number;
  locale: Locale;
  payment: Payment;
  riichiSticks: number;
  rule: RuleKind;
  seatWind: Direction;
  winMethod: WinMethod;
}

export function paymentText(input: PaymentTextInput): PaymentText {
  const t = messagesFor(input.locale);
  const winnerIsDealer = input.seatWind === 'east';
  const payerCount = input.rule === 'sanma' ? 2 : 3;
  const shared = {
    sticks:
      input.riichiSticks > 0
        ? t.paymentSticks(
            input.riichiSticks,
            formatPoints(input.payment.riichiStickBonus),
          )
        : undefined,
    totalReceipt: input.payment.totalReceipt,
  };

  if (input.winMethod === 'ron') {
    const honba = honbaBonus(input.rule, 'ron', input.honba);
    const baseRon =
      (input.payment.ron?.amount ?? input.payment.fromPlayers) - honba;
    return {
      ...shared,
      amount: formatPoints(baseRon),
      honba: honbaText(input.honba, honba, t.paymentHonba),
      shares: [
        {
          amount: input.payment.ron?.amount ?? input.payment.fromPlayers,
          count: 1,
          kind: 'discarder',
        },
      ],
    };
  }

  const tsumo = input.payment.tsumo;
  if (!tsumo) {
    throw new Error('A tsumo payment needs its per-player amounts');
  }
  const honba = honbaBonus(input.rule, 'tsumo', input.honba);
  const baseDealer =
    (winnerIsDealer ? tsumo.fromEachNonDealer : tsumo.fromDealer) - honba;
  const baseChild = tsumo.fromEachNonDealer - honba;
  return {
    ...shared,
    amount: winnerIsDealer
      ? t.paymentAll(formatPoints(baseDealer))
      : `${formatPoints(baseDealer)}-${formatPoints(baseChild)}`,
    honba: honbaText(input.honba, honba * payerCount, t.paymentHonba),
    shares: winnerIsDealer
      ? [
          {
            amount: tsumo.fromEachNonDealer,
            count: payerCount,
            kind: 'each',
          },
        ]
      : [
          { amount: tsumo.fromDealer, count: 1, kind: 'dealer' },
          {
            amount: tsumo.fromEachNonDealer,
            count: payerCount - 1,
            kind: 'nonDealer',
          },
        ],
  };
}

function honbaText(
  honba: number,
  total: number,
  format: (honba: number, bonus: string) => string,
): string | undefined {
  return honba > 0 && total > 0
    ? format(honba, formatPoints(total))
    : undefined;
}
