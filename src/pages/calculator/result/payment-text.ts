/**
 * 雀魂-style announcement strings for a scored hand. Base payments exclude
 * honba; the annotations and the headline receipt include it.
 */
import type {
  Direction,
  Payment,
  RuleKind,
  WinMethod,
} from '../../../core/types';

/** Every individual payment is rounded up to the next 100 points. */
const PAYMENT_UNIT = 100;

export interface PaymentShare {
  /** Per-player amount including honba. */
  amount: number;
  count: number;
  kind: PaymentShareKind;
}

export type PaymentShareKind = 'dealer' | 'discarder' | 'each' | 'nonDealer';

export interface PaymentText {
  /** `8000`, `4000-2000` (親-子) or `4000オール`. */
  amount: string;
  /** `本場2 +600` when honba is paid. */
  honba?: string;
  shares: PaymentShare[];
  /** `供托3 +3000` when the winner collects riichi sticks. */
  sticks?: string;
  totalReceipt: number;
}

export interface PaymentTextInput {
  basicPoints: number;
  honba: number;
  payment: Payment;
  riichiSticks: number;
  rule: RuleKind;
  seatWind: Direction;
  winMethod: WinMethod;
}

export function paymentText(input: PaymentTextInput): PaymentText {
  const baseDealer = roundUp(2 * input.basicPoints);
  const baseChild = roundUp(input.basicPoints);
  const winnerIsDealer = input.seatWind === 'east';
  const payerCount = input.rule === 'sanma' ? 2 : 3;
  const shared = {
    sticks:
      input.riichiSticks > 0
        ? `供托${String(input.riichiSticks)} +${String(input.payment.riichiStickBonus)}`
        : undefined,
    totalReceipt: input.payment.totalReceipt,
  };

  if (input.winMethod === 'ron') {
    const baseRon = roundUp((winnerIsDealer ? 6 : 4) * input.basicPoints);
    const honbaTotal = input.payment.ron
      ? input.payment.ron.amount - baseRon
      : 0;
    return {
      ...shared,
      amount: String(baseRon),
      honba: honbaText(input.honba, honbaTotal),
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
  const honbaPerPayer = winnerIsDealer
    ? tsumo.fromEachNonDealer - baseDealer
    : tsumo.fromDealer - baseDealer;
  return {
    ...shared,
    amount: winnerIsDealer
      ? `${String(baseDealer)}オール`
      : `${String(baseDealer)}-${String(baseChild)}`,
    honba: honbaText(input.honba, honbaPerPayer * payerCount),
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

function honbaText(honba: number, total: number): string | undefined {
  return honba > 0 && total > 0
    ? `本場${String(honba)} +${String(total)}`
    : undefined;
}

function roundUp(value: number): number {
  return Math.ceil(value / PAYMENT_UNIT) * PAYMENT_UNIT;
}
