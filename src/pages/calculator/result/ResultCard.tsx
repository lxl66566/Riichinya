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
    <header class="calc-result-head">
      <div class="calc-announcement">
        <span class="calc-method">
          {winMethodLabel(props.hand.winMethod, locale())}
        </span>
        <span class="calc-amount">
          {payment().amount}
          {t().pointUnit}
        </span>
        <Show when={limit()}>
          {text => (
            <span
              class={cx(
                'calc-limit',
                limitToneClass(props.interpretation.basicPoints),
              )}
            >
              {text()}
            </span>
          )}
        </Show>
      </div>
      <div class="calc-headline">
        <span class="calc-headline-number">
          {formatPoints(props.interpretation.payment.fromPlayers)}
        </span>
        <span class="calc-headline-unit">{t().pointUnit}</span>
      </div>
      <p aria-live="polite" class="calc-sr">
        {announced()}
      </p>
      <ul class="calc-notes">
        <Show when={payment().honba}>{text => <li>{text()}</li>}</Show>
        <Show when={payment().sticks}>{text => <li>{text()}</li>}</Show>
        <Show when={props.interpretation.payment.riichiStickBonus > 0}>
          <li>
            {t().resultWithPot(
              formatPoints(props.interpretation.payment.totalReceipt),
            )}
          </li>
        </Show>
        <li>{t().fuHan(props.interpretation.fu, props.interpretation.han)}</li>
      </ul>
      <ul aria-label={t().resultShares} class="calc-shares">
        <For each={payment().shares}>
          {share => (
            <li class="calc-share">
              <span class="calc-share-label">{shareLabel(share)}</span>
              <span class="calc-share-amount">
                {formatPoints(share.amount)}
              </span>
            </li>
          )}
        </For>
      </ul>
    </header>
  );
}

export default ResultCard;
