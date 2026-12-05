/** Yaku badges and dora chips for one interpretation. */
import { For, type JSX } from 'solid-js';

import { cx } from '../../../components/ui/cx';
import type { ScoreInterpretation } from '../../../core/types';
import { useMessages } from '../../../i18n/use-messages';
import { getSettingsStore } from '../../../store/settings';
import { doraChips, yakuBadge } from './labels';

export interface YakuListProps {
  interpretation: ScoreInterpretation;
}

function YakuList(props: YakuListProps): JSX.Element {
  const settings = getSettingsStore();
  const t = useMessages();
  const locale = (): 'ja' | 'zh' => settings.value().locale;
  return (
    <section aria-label={t().yakuSectionTitle} class="calc-section">
      <div class="calc-section-head">
        <h3 class="calc-section-title">{t().yakuSectionTitle}</h3>
        <span class="calc-section-hint">
          {t().yakuSummary(
            props.interpretation.yakuHan,
            props.interpretation.han,
          )}
        </span>
      </div>
      <ul class="calc-yaku-list">
        <For each={props.interpretation.yaku}>
          {hit => {
            const badge = yakuBadge(hit, locale());
            return (
              <li class="calc-yaku">
                <span class="calc-yaku-names">
                  <span class="calc-yaku-ja">{badge.name}</span>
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
      <ul aria-label={t().yakuSectionTitle} class="calc-dora">
        <For each={doraChips(props.interpretation.dora, locale())}>
          {chip => (
            <li
              aria-label={t().doraChipAria(chip.key, chip.count)}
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
