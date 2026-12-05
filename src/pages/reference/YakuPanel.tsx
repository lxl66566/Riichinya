/** 役一覧 panel: yaku catalog with a text filter. */
import { createMemo, createSignal, For, type JSX, Show } from 'solid-js';

import {
  YAKU_GROUPS,
  YAKU_ROWS,
  type YakuRow,
  yakuMeta,
} from '../../core/yaku-catalog';
import { yakuText } from '../../i18n/reference-ja';
import { useLocale, useMessages } from '../../i18n/use-messages';

export interface YakuPanelProps {
  class?: string;
}

function hanText(value: null | number): string {
  return value === null ? '—' : String(value);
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
      <div class="hidden gap-x-3 border-b border-[var(--border)] py-1 text-xs text-[var(--text-muted)] md:grid md:grid-cols-[minmax(0,11rem)_2.5rem_2.5rem_minmax(0,1fr)]">
        <span>{t().refYakuNameColumn}</span>
        <span class="text-center">{t().refYakuClosed}</span>
        <span class="text-center">{t().refYakuOpen}</span>
        <span>{t().refYakuDescription}</span>
      </div>
      <p class="pt-1 text-xs text-[var(--text-muted)] md:hidden">
        {t().refYakuMobileHint}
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
                  <div class="grid grid-cols-[minmax(0,1fr)_2.5rem_2.5rem] gap-x-2 border-b border-[var(--border)] py-1.5 text-xs md:grid-cols-[minmax(0,11rem)_2.5rem_2.5rem_minmax(0,1fr)] md:gap-x-3">
                    <div class="flex flex-wrap items-baseline gap-1">
                      <span class="text-sm font-semibold text-[var(--text)]">
                        {meta.ja}
                      </span>
                      <Show when={meta.zh !== meta.ja}>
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
                    </div>
                    <div class="text-center text-xs text-[var(--text-muted)]">
                      {hanText(row.hanClosed)}
                    </div>
                    <div class="text-center text-xs text-[var(--text-muted)]">
                      {hanText(row.hanOpen)}
                    </div>
                    <div class="col-span-3 md:col-span-1">
                      <span class="text-xs text-[var(--text-muted)]">
                        {yakuText(row, locale()).description}
                      </span>
                      <span class="text-xs text-[var(--text-muted)]">
                        {' · '}
                        {yakuText(row, locale()).stacking}
                      </span>
                    </div>
                  </div>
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
