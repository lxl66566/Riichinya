/** Yaku badges and dora chips for one interpretation. */
import { For, Show, type JSX } from 'solid-js';

import { cx } from '../../../components/ui/cx';
import type { ScoreInterpretation } from '../../../core/types';
import { doraChips, yakuBadge } from './labels';

export interface YakuListProps {
  interpretation: ScoreInterpretation;
}

function YakuList(props: YakuListProps): JSX.Element {
  return (
    <section aria-label="役与宝牌" class="calc-section">
      <div class="calc-section-head">
        <h3 class="calc-section-title">役与宝牌</h3>
        <span class="calc-section-hint">
          役 {String(props.interpretation.yakuHan)} 翻 · 合计{' '}
          {String(props.interpretation.han)} 翻
        </span>
      </div>
      <ul class="calc-yaku-list">
        <For each={props.interpretation.yaku}>
          {hit => {
            const badge = yakuBadge(hit);
            return (
              <li class="calc-yaku">
                <span class="calc-yaku-names">
                  <span class="calc-yaku-ja">{badge.ja}</span>
                  <Show when={badge.zh !== badge.ja}>
                    <span class="calc-yaku-zh">{badge.zh}</span>
                  </Show>
                </span>
                <span
                  class={cx(
                    'calc-yaku-han',
                    badge.multiplier > 0 && 'calc-yaku-han--yakuman',
                  )}
                >
                  {badge.han}
                </span>
              </li>
            );
          }}
        </For>
      </ul>
      <ul aria-label="宝牌" class="calc-dora">
        <For each={doraChips(props.interpretation.dora)}>
          {chip => (
            <li
              aria-label={`${chip.label}宝牌 ${String(chip.count)} 张`}
              class={cx(
                'calc-dora-chip',
                chip.count === 0 && 'calc-dora-chip--empty',
              )}
            >
              <span class="calc-dora-label">{chip.label}</span>
              <span class="calc-dora-count">{String(chip.count)}</span>
            </li>
          )}
        </For>
      </ul>
    </section>
  );
}

export default YakuList;
