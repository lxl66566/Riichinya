/** Yaku badges and dora chips for one interpretation. */
import { For, Show, type JSX } from 'solid-js';

import { cx } from '../../../components/ui/cx';
import type { ScoreInterpretation } from '../../../core/types';
import { useMessages } from '../../../i18n/use-messages';
import { getSettingsStore } from '../../../store/settings';
import { useHandRule } from '../rule-context';
import { doraChips, isYakumanInterpretation, yakuBadge } from './labels';

export interface YakuListProps {
  interpretation: ScoreInterpretation;
}

function YakuList(props: YakuListProps): JSX.Element {
  const settings = getSettingsStore();
  const t = useMessages();
  const rule = useHandRule();
  const locale = (): 'ja' | 'zh' => settings.value().locale;
  return (
    <section aria-label={t().yakuSectionTitle} class="calc-section">
      <div class="calc-section-head">
        <h3 class="calc-section-title">{t().yakuSectionTitle}</h3>
        {/* Yakuman badges carry the tier; han totals only apply to ordinary hands. */}
        <Show when={!isYakumanInterpretation(props.interpretation)}>
          <span class="calc-section-hint">
            {t().yakuSummary(
              props.interpretation.yakuHan,
              props.interpretation.han,
            )}
          </span>
        </Show>
      </div>
      <ul class="flex flex-col gap-0.5">
        <For each={props.interpretation.yaku}>
          {hit => {
            // The For body runs once per hit, so the badge stays a function
            // to keep the locale read reactive across a language switch.
            const badge = () => yakuBadge(hit, locale());
            return (
              <li class="flex items-center justify-between gap-2 border-b border-[var(--surface-sunken)] py-[3px] last:border-b-0">
                <span class="flex min-w-0 flex-wrap items-baseline gap-1">
                  <span class="text-sm font-semibold">{badge().name}</span>
                </span>
                <span
                  class={cx(
                    'shrink-0 rounded-[var(--radius-pill)] px-2 py-px text-xs font-semibold tabular-nums',
                    badge().multiplier > 0
                      ? 'bg-[var(--danger-soft)] text-[var(--danger)]'
                      : 'bg-[var(--surface-sunken)] text-[var(--text-muted)]',
                  )}
                >
                  {badge().han}
                </span>
              </li>
            );
          }}
        </For>
      </ul>
      <ul aria-label={t().yakuSectionTitle} class="flex flex-wrap gap-1.5">
        <For each={doraChips(props.interpretation.dora, locale(), rule())}>
          {chip => (
            <li
              aria-label={t().doraChipAria(chip.key, chip.count)}
              class={cx(
                'inline-flex items-baseline gap-1 rounded-[var(--radius-pill)] bg-[var(--surface-sunken)] px-2 py-0.5 text-xs tabular-nums',
                chip.count === 0 && 'opacity-45',
              )}
            >
              <span class="text-[var(--text-muted)]">{chip.label}</span>
              <span class="font-bold">{String(chip.count)}</span>
            </li>
          )}
        </For>
      </ul>
    </section>
  );
}

export default YakuList;
