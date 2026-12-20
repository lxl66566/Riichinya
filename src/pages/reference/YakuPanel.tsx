/** 役一覧 panel: yaku catalog with example hands and a text filter. */
import { createMemo, createSignal, For, type JSX, Show } from 'solid-js';

import {
  YAKU_GROUPS,
  YAKU_ROWS,
  type YakuRow,
  yakuMeta,
} from '../../core/yaku-catalog';
import { yakuText } from '../../i18n/reference-ja';
import { useLocale, useMessages } from '../../i18n/use-messages';
import YakuHandExample from './YakuHandExample';

export interface YakuPanelProps {
  class?: string;
}

function HanBadge(props: { label: string; value: null | number }): JSX.Element {
  return (
    <span class="inline-flex items-baseline gap-1 rounded-[var(--radius-pill)] bg-[var(--surface-sunken)] px-1.5 py-px text-[11px] text-[var(--text-muted)] tabular-nums">
      <span>{props.label}</span>
      <span class="font-semibold text-[var(--text)]">
        {hanText(props.value)}
      </span>
    </span>
  );
}

function hanText(value: null | number): string {
  return String(value ?? 0);
}

function YakuPanel(props: YakuPanelProps): JSX.Element {
  const t = useMessages();
  const locale = useLocale();
  const [query, setQuery] = createSignal('');

  /** Matches both zh catalog copy and the ja overlay, whatever the locale. */
  const matchesQuery = (row: YakuRow): boolean => {
    const text = query().trim().toLowerCase();
    if (text === '') {
      return true;
    }
    const meta = yakuMeta(row);
    const ja = yakuText(row, 'ja');
    return [
      meta.ja,
      meta.zh,
      meta.en,
      meta.description,
      row.stacking,
      ja.description,
      ja.stacking,
    ].some(value => value.toLowerCase().includes(text));
  };

  /** Groups with their filtered rows, recomputed only when the filter changes. */
  const yakuGroups = createMemo(() =>
    YAKU_GROUPS.map(group => ({
      group,
      rows: YAKU_ROWS.filter(row => row.group === group && matchesQuery(row)),
    })).filter(entry => entry.rows.length > 0),
  );

  const matchCount = createMemo(() =>
    yakuGroups().reduce((sum, entry) => sum + entry.rows.length, 0),
  );

  return (
    <section class={props.class} id="reference-yaku">
      <h2 class="ref-heading pt-3 text-base font-bold">{t().refPanelYaku}</h2>
      <div class="ref-search-row flex items-center gap-2 pt-2">
        <input
          aria-label={t().refSearchAria}
          class="ui-field flex-1 text-sm"
          onInput={event => {
            setQuery(event.currentTarget.value);
          }}
          placeholder={t().refSearchPlaceholder}
          type="search"
          value={query()}
        />
        <Show when={query() !== ''}>
          <button
            aria-label={t().refSearchClearAria}
            class="min-h-[var(--touch-target)] min-w-[var(--touch-target)] shrink-0 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-sunken)] px-2.5 text-[13px] text-[var(--text-muted)]"
            onClick={() => {
              setQuery('');
            }}
            type="button"
          >
            {t().refSearchClear}
          </button>
        </Show>
      </div>
      <p class="pt-1 text-xs text-[var(--text-muted)]">
        {t().refYakuMobileHint}
      </p>
      {/* A single live region for the match count; with no match it becomes the
          visible empty state instead of leaving the list area blank. */}
      <p
        aria-live="polite"
        class={
          yakuGroups().length === 0
            ? 'pt-3 text-sm text-[var(--text-muted)]'
            : 'sr-only'
        }
        role="status"
      >
        {yakuGroups().length === 0
          ? t().refYakuEmpty
          : t().refYakuCount(matchCount())}
      </p>
      <For each={yakuGroups()}>
        {entry => (
          <>
            <h3 class="pt-3 text-sm font-bold">
              {t().yakuGroupLabel(entry.group)}
            </h3>
            <For each={entry.rows}>
              {row => {
                const meta = yakuMeta(row);
                return (
                  <article
                    class="flex flex-col gap-2 border-b border-[var(--border)] py-2.5 md:flex-row md:items-center md:gap-4"
                    data-yaku={meta.zh}
                  >
                    <div class="min-w-0 flex-1">
                      <div class="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                        <span class="text-sm font-semibold text-[var(--text)]">
                          {meta.ja}
                        </span>
                        <Show when={locale() === 'zh' && meta.zh !== meta.ja}>
                          <span class="text-xs text-[var(--text-muted)]">
                            {meta.zh}
                          </span>
                        </Show>
                        <Show when={row.yakumanMultiplier > 0}>
                          <span
                            class={
                              row.yakumanMultiplier === 2
                                ? 'rounded-[var(--radius-sm)] bg-[var(--limit-double-yakuman-fg)] px-1 text-[10px] font-semibold text-[var(--limit-double-yakuman-bg)]'
                                : 'rounded-[var(--radius-sm)] bg-[var(--limit-yakuman-fg)] px-1 text-[10px] font-semibold text-[var(--limit-yakuman-bg)]'
                            }
                          >
                            {row.yakumanMultiplier === 2
                              ? t().limit('double-yakuman')
                              : t().limit('yakuman')}
                          </span>
                        </Show>
                        <Show
                          when={row.hanClosed !== null || row.hanOpen !== null}
                        >
                          <span class="ml-auto flex shrink-0 gap-1">
                            <HanBadge
                              label={t().refYakuClosed}
                              value={row.hanClosed}
                            />
                            <HanBadge
                              label={t().refYakuOpen}
                              value={row.hanOpen}
                            />
                          </span>
                        </Show>
                      </div>
                      <p class="pt-1 text-xs text-[var(--text-muted)]">
                        {yakuText(row, locale()).description}
                      </p>
                      <p class="pt-0.5 text-xs text-[var(--text-muted)]">
                        <span class="font-semibold">{t().refYakuStacking}</span>{' '}
                        {yakuText(row, locale()).stacking}
                      </p>
                    </div>
                    <YakuHandExample
                      class="md:order-first md:w-[28rem] md:shrink-0"
                      example={row.example}
                    />
                  </article>
                );
              }}
            </For>
          </>
        )}
      </For>
    </section>
  );
}

export default YakuPanel;
