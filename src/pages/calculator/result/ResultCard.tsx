/** Headline of one scored interpretation. */
import { For, Show, type JSX } from 'solid-js';

import { cx } from '../../../components/ui/cx';
import type { HandInput, ScoreInterpretation } from '../../../core/types';
import { formatPoints } from '../../game/deltas';
import { SEAT_LABELS } from '../input/hand';
import { createAnnouncedText } from '../live-text';
import { METHOD_NAMES, METHOD_LABELS } from './labels';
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

const SHARE_LABELS: Record<PaymentShareKind, string> = {
  dealer: '親',
  discarder: '放铳',
  each: '每家',
  nonDealer: '子',
};

function ResultCard(props: ResultCardProps): JSX.Element {
  const payment = () =>
    paymentText({
      honba: props.hand.honba,
      payment: props.interpretation.payment,
      riichiSticks: props.hand.riichiSticks,
      rule: props.hand.rule,
      seatWind: props.hand.seatWind,
      winMethod: props.hand.winMethod,
    });
  const limit = () => limitLabel(props.interpretation.limit);
  // The headline changes with every tile, so it is announced once it settles.
  const announced = createAnnouncedText(
    () =>
      `${METHOD_NAMES[props.hand.winMethod]} ${formatPoints(props.interpretation.payment.fromPlayers)}点`,
  );
  const shareLabel = (share: PaymentShare): string => {
    const label =
      share.kind === 'discarder' && props.hand.from !== undefined
        ? `${SHARE_LABELS.discarder} ${SEAT_LABELS[props.hand.from]}`
        : SHARE_LABELS[share.kind];
    return share.count > 1 ? `${label} ×${String(share.count)}` : label;
  };

  return (
    <header class="calc-result-head">
      <div class="calc-announcement">
        <span class="calc-method">{METHOD_LABELS[props.hand.winMethod]}</span>
        <span class="calc-amount">{payment().amount}点</span>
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
        <span class="calc-headline-unit">点</span>
      </div>
      <p aria-live="polite" class="calc-sr">
        {announced()}
      </p>
      <ul class="calc-notes">
        <Show when={payment().honba}>{text => <li>{text()}</li>}</Show>
        <Show when={payment().sticks}>{text => <li>{text()}</li>}</Show>
        <Show when={props.interpretation.payment.riichiStickBonus > 0}>
          <li>
            含供托合计 {formatPoints(props.interpretation.payment.totalReceipt)}
            点
          </li>
        </Show>
        <li>
          {String(props.interpretation.fu)}符 {String(props.interpretation.han)}
          翻
        </li>
      </ul>
      <ul aria-label="支付明细" class="calc-shares">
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
