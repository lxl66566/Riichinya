/** Headline of one scored interpretation. */
import { For, Show, type JSX } from 'solid-js';

import { cx } from '../../../components/ui/cx';
import type { HandInput, ScoreInterpretation } from '../../../core/types';
import { seatLabel, winMethodLabel } from '../../../i18n/terms';
import { useMessages } from '../../../i18n/use-messages';
import { getSettingsStore } from '../../../store/settings';
import { formatPoints } from '../../game/deltas';
import { createAnnouncedText } from '../live-text';
import { limitLabel, limitToneClass } from './limit';
import {
  paymentText,
  type PaymentShare,
  type PaymentShareKind,
} from './payment-text';

export interface ResultCardProps {
  hand: HandInput;
  interpretation: ScoreInterpretation;
}

function ResultCard(props: ResultCardProps): JSX.Element {
  const settings = getSettingsStore();
  const t = useMessages();
  const locale = (): 'ja' | 'zh' => settings.value().locale;
  const shareLabels = (): Record<PaymentShareKind, string> => ({
    dealer: t().shareDealer,
    discarder: t().shareDiscarder,
    each: t().shareEach,
    nonDealer: t().shareNonDealer,
  });
  const payment = () =>
    paymentText({
      honba: props.hand.honba,
      locale: locale(),
      payment: props.interpretation.payment,
      riichiSticks: props.hand.riichiSticks,
      rule: props.hand.rule,
      seatWind: props.hand.seatWind,
      winMethod: props.hand.winMethod,
    });
  const limit = (): string | undefined =>
    limitLabel(props.interpretation.limit, locale());
  // The headline changes with every tile, so it is announced once it settles.
  const announced = createAnnouncedText(
    () =>
      `${winMethodLabel(props.hand.winMethod, locale())} ${formatPoints(props.interpretation.payment.fromPlayers)}${t().pointUnit}`,
  );
  const shareLabel = (share: PaymentShare): string => {
    const label =
      share.kind === 'discarder' && props.hand.from !== undefined
        ? `${shareLabels().discarder} ${seatLabel(props.hand.from, locale())}`
        : shareLabels()[share.kind];
    return share.count > 1 ? t().resultShareCount(label, share.count) : label;
  };

  return (
    <header class="flex flex-col gap-2">
      <div class="flex flex-wrap items-center gap-2">
        <span class="text-sm font-bold text-[var(--text-muted)]">
          {winMethodLabel(props.hand.winMethod, locale())}
        </span>
        <span class="text-base font-bold tabular-nums">
          {payment().amount}
          {t().pointUnit}
        </span>
        <Show when={limit()}>
          {text => (
            <span
              class={cx(
                'rounded-[var(--radius-pill)] px-2.5 py-0.5 text-xs font-bold',
                limitToneClass(props.interpretation.basicPoints),
              )}
            >
              {text()}
            </span>
          )}
        </Show>
      </div>
      <div class="flex items-baseline gap-1 leading-none">
        <span class="text-[40px] font-extrabold tracking-[-0.02em] tabular-nums">
          {formatPoints(props.interpretation.payment.fromPlayers)}
        </span>
        <span class="text-sm text-[var(--text-muted)]">{t().pointUnit}</span>
      </div>
      <p aria-live="polite" class="sr-only">
        {announced()}
      </p>
      <ul class="flex flex-wrap gap-x-2 gap-y-1 text-xs text-[var(--text-muted)] tabular-nums">
        <Show when={payment().honba}>{text => <li>{text()}</li>}</Show>
        <Show when={payment().sticks}>{text => <li>{text()}</li>}</Show>
        <Show when={props.interpretation.payment.riichiStickBonus > 0}>
          <li>
            {t().resultWithPot(
              formatPoints(props.interpretation.payment.totalReceipt),
            )}
          </li>
        </Show>
        <Show when={props.interpretation.limit === undefined}>
          <li>
            {t().fuHan(props.interpretation.fu, props.interpretation.han)}
          </li>
        </Show>
      </ul>
      <ul aria-label={t().resultShares} class="flex flex-wrap gap-x-2 gap-y-1">
        <For each={payment().shares}>
          {share => (
            <li class="inline-flex items-baseline gap-1.5 rounded-[var(--radius-pill)] bg-[var(--surface-sunken)] px-2 py-[3px] text-xs tabular-nums">
              <span class="text-[var(--text-muted)]">{shareLabel(share)}</span>
              <span class="font-bold">{formatPoints(share.amount)}</span>
              {/* The dealer pays double on a non-dealer tsumo, so flag the
                  share instead of leaving the asymmetry unexplained. */}
              <Show when={share.kind === 'dealer'}>
                <span class="text-[var(--text-muted)]">
                  {t().shareDealerDouble}
                </span>
              </Show>
            </li>
          )}
        </For>
      </ul>
    </header>
  );
}

export default ResultCard;
