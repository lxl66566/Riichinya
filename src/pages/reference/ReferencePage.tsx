import { createMemo, createSignal, For, type JSX, Show } from 'solid-js';

import { cx } from '../../components/ui/cx';
import SegmentedControl, {
  type SegmentedOption,
} from '../../components/ui/SegmentedControl';
import { FU_SECTIONS } from '../../core/fu-table';
import {
  buildFuScoreRows,
  buildTierScoreRows,
  type FuScoreRow,
  type ScoreAmounts,
  type ScoreCell,
  type TierScoreRow,
} from '../../core/score-table';
import type { WinMethod } from '../../core/types';
import {
  YAKU_GROUPS,
  YAKU_ROWS,
  type YakuRow,
  yakuMeta,
} from '../../core/yaku-catalog';
import { limitLabel, winMethodLabel } from '../../i18n/terms';
import { useLocale, useMessages } from '../../i18n/use-messages';
import { limitToneClass } from '../calculator/result/limit';

import './reference.css';

const HAN_COLUMNS: readonly number[] = [1, 2, 3, 4];

const WIDE_SCREEN = '(width >= 48rem)';

type PanelId = 'fu' | 'sanma' | 'score' | 'yaku';

/** Payment to show for one score; tsumo on a non-dealer splits dealer/child. */
function amountText(
  values: ScoreAmounts,
  winMethod: WinMethod,
  dealer: boolean,
): string {
  if (dealer) {
    return String(winMethod === 'ron' ? values.dealerRon : values.dealerTsumo);
  }
  if (winMethod === 'ron') {
    return String(values.childRon);
  }
  return `${String(values.childTsumo.nonDealer)}/${String(values.childTsumo.dealer)}`;
}

function cellOf(row: FuScoreRow, han: number): ScoreCell | undefined {
  return han < row.minHan ? undefined : row.cells[han - row.minHan];
}

function hanText(value: null | number): string {
  return value === null ? '—' : String(value);
}

/** Panels below the wide-screen mark swap through display utilities; `ref-panel` stays as the print-sheet hook. */
const panelClass = (active: boolean): string =>
  cx(
    'ref-panel scroll-mt-[72px] md:block min-[720px]:scroll-mt-[calc(var(--header-h)+72px)]',
    active ? 'block' : 'hidden',
  );

function ReferencePage(): JSX.Element {
  const t = useMessages();
  const locale = useLocale();
  const [panel, setPanel] = createSignal<PanelId>('score');
  const [dealer, setDealer] = createSignal(false);
  const [winMethod, setWinMethod] = createSignal<WinMethod>('ron');
  const [query, setQuery] = createSignal('');

  const fuRows = buildFuScoreRows();
  const tierRows = buildTierScoreRows();

  const panels = createMemo<readonly SegmentedOption<PanelId>[]>(() => [
    { label: t().refPanelScore, value: 'score' },
    { label: t().refPanelFu, value: 'fu' },
    { label: t().refPanelYaku, value: 'yaku' },
    { label: t().refPanelSanma, value: 'sanma' },
  ]);
  const dealerOptions = createMemo<
    readonly SegmentedOption<'child' | 'dealer'>[]
  >(() => [
    { label: t().childShort, value: 'child' },
    { label: t().dealerShort, value: 'dealer' },
  ]);
  const methodOptions = createMemo<readonly SegmentedOption<WinMethod>[]>(
    () => [
      { label: winMethodLabel('ron', locale()), value: 'ron' },
      { label: winMethodLabel('tsumo', locale()), value: 'tsumo' },
    ],
  );

  const selectPanel = (id: PanelId) => {
    setPanel(id);
    // Wide screens render every panel, so the same control scrolls to it instead.
    if (window.matchMedia(WIDE_SCREEN).matches) {
      document.getElementById(`reference-${id}`)?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    }
  };

  const matchesQuery = (row: YakuRow): boolean => {
    const text = query().trim().toLowerCase();
    if (text === '') {
      return true;
    }
    const meta = yakuMeta(row);
    return [meta.ja, meta.zh, meta.en, meta.description, row.stacking].some(
      value => value.toLowerCase().includes(text),
    );
  };

  /** Groups with their filtered rows, recomputed only when the filter changes. */
  const yakuGroups = createMemo(() =>
    YAKU_GROUPS.map(group => ({
      group,
      rows: YAKU_ROWS.filter(row => row.group === group && matchesQuery(row)),
    })).filter(entry => entry.rows.length > 0),
  );

  return (
    <div class="ref-page mx-auto w-full max-w-5xl px-3 pb-16">
      <nav
        aria-label={t().refSubnavAria}
        class="ref-subnav sticky top-0 z-4 flex [scrollbar-width:none] gap-1 overflow-x-auto border-b border-[var(--border)] bg-[var(--surface-raised)] py-2 min-[720px]:top-[var(--header-h)]"
      >
        <For each={panels()}>
          {item => (
            <button
              aria-pressed={panel() === item.value}
              class={cx(
                'min-h-[var(--touch-target)] shrink-0 rounded-[var(--radius-md)] border px-3.5 text-sm transition-[background-color,color] duration-120',
                panel() === item.value
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] font-semibold text-[var(--accent)]'
                  : 'border-[var(--border)] bg-transparent text-[var(--text-muted)] hover:bg-[var(--surface-sunken)] hover:text-[var(--text)]',
              )}
              onClick={() => {
                selectPanel(item.value);
              }}
              type="button"
            >
              {item.label}
            </button>
          )}
        </For>
      </nav>

      <section class={panelClass(panel() === 'score')} id="reference-score">
        <h2 class="ref-heading pt-3 text-base font-bold">
          {t().refPanelScore}
        </h2>
        <p class="hidden py-1 text-sm font-bold text-black print:block">
          {`${t().refPanelScore}（${dealer() ? t().dealerShort : t().childShort}・${winMethodLabel(winMethod(), locale())}）`}
        </p>
        <div class="ref-filters flex flex-wrap items-center gap-2 py-2">
          <SegmentedControl
            label={t().shareDealer}
            onChange={value => {
              setDealer(value === 'dealer');
            }}
            options={dealerOptions()}
            value={dealer() ? 'dealer' : 'child'}
          />
          <SegmentedControl
            label={t().winMethodField}
            onChange={value => {
              setWinMethod(value);
            }}
            options={methodOptions()}
            value={winMethod()}
          />
          <span class="text-xs text-[var(--text-muted)]">
            {winMethod() === 'ron'
              ? t().refRonHint
              : dealer()
                ? t().refTsumoAllHint
                : t().refTsumoSplitHint}
          </span>
        </div>

        <table class="ref-table table-fixed">
          <thead>
            <tr>
              <th class="w-14">{t().fuColumn}</th>
              <For each={HAN_COLUMNS}>
                {han => <th>{`${String(han)}${t().hanUnit}`}</th>}
              </For>
            </tr>
          </thead>
          <tbody>
            <For each={fuRows}>
              {row => (
                <tr>
                  <th class="w-14">
                    {row.fu}
                    <Show when={row.note}>
                      <span class="text-xs text-[var(--text-muted)]">*</span>
                    </Show>
                  </th>
                  <For each={HAN_COLUMNS}>
                    {han => {
                      const cell = cellOf(row, han);
                      return (
                        <td
                          class={
                            cell
                              ? `ref-cell ${limitToneClass(cell.basicPoints)}`
                              : 'text-[var(--text-muted)]'
                          }
                        >
                          {cell
                            ? amountText(cell.values, winMethod(), dealer())
                            : '—'}
                        </td>
                      );
                    }}
                  </For>
                </tr>
              )}
            </For>
          </tbody>
        </table>

        <table class="ref-table mt-3">
          <thead>
            <tr>
              <th class="w-20">{t().refColumnName}</th>
              <th class="w-16">{t().refColumnHan}</th>
              <th>{t().refColumnPoints}</th>
            </tr>
          </thead>
          <tbody>
            <For each={tierRows}>
              {row => (
                <tr>
                  <th>{limitLabel(row.tier, locale())}</th>
                  <td>{tierHanText(row, t().hanUnit)}</td>
                  <td class={`ref-cell ${limitToneClass(row.basicPoints)}`}>
                    {amountText(row, winMethod(), dealer())}
                  </td>
                </tr>
              )}
            </For>
          </tbody>
        </table>

        <ul class="flex flex-col gap-1 pt-3 text-xs text-[var(--text-muted)]">
          <For each={fuRows.filter(row => row.note !== undefined)}>
            {row => <li>{t().refFuNote(row.fu, row.note ?? '')}</li>}
          </For>
          <li>{t().refManganNote}</li>
          <li>{t().refKiriageNote}</li>
          <li>{t().refWindPairNote}</li>
          <li>{t().refKazoeNote}</li>
        </ul>
      </section>

      <section class={panelClass(panel() === 'fu')} id="reference-fu">
        <h2 class="ref-heading pt-3 text-base font-bold">{t().refPanelFu}</h2>
        <table class="ref-table mt-2">
          <thead>
            <tr>
              <th class="w-16">{t().fuItemColumn}</th>
              <th>{t().refFuRuleColumn}</th>
              <th class="w-12">{t().refFuCountColumn}</th>
              <th>{t().refFuNoteColumn}</th>
            </tr>
          </thead>
          <tbody>
            <For each={FU_SECTIONS}>
              {section => (
                <For each={section.rows}>
                  {(rule, index) => (
                    <tr>
                      <Show when={index() === 0}>
                        <th
                          class="align-middle font-normal"
                          rowSpan={section.rows.length}
                        >
                          {section.label}
                        </th>
                      </Show>
                      <td>
                        {rule.label}
                        <span class="text-xs text-[var(--text-muted)]">
                          {' '}
                          {rule.term}
                        </span>
                      </td>
                      <td>
                        {rule.fixed ? String(rule.fu) : `+${String(rule.fu)}`}
                      </td>
                      <td class="text-xs text-[var(--text-muted)]">
                        {rule.note}
                      </td>
                    </tr>
                  )}
                </For>
              )}
            </For>
          </tbody>
        </table>
        <p class="pt-2 text-xs text-[var(--text-muted)]">
          {t().refFuTotalHint}
        </p>
      </section>

      <section class={panelClass(panel() === 'yaku')} id="reference-yaku">
        <h2 class="ref-heading pt-3 text-base font-bold">{t().refPanelYaku}</h2>
        <div class="ref-search-row flex items-center gap-2 pt-2">
          <input
            aria-label={t().refSearchAria}
            class="min-h-[var(--touch-target)] flex-1 rounded-[var(--radius-sm)] border border-[var(--border-strong)] bg-[var(--surface-raised)] px-2.5 text-sm text-[var(--text)]"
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
                          {meta.description}
                        </span>
                        <span class="text-xs text-[var(--text-muted)]">
                          {' · '}
                          {row.stacking}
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

      <section class={panelClass(panel() === 'sanma')} id="reference-sanma">
        <h2 class="ref-heading pt-3 text-base font-bold">
          {t().refPanelSanma}
        </h2>
        <ul class="grid grid-cols-[minmax(0,1fr)] gap-2 pt-3 min-[640px]:grid-cols-2">
          <For each={t().refSanmaNotes}>
            {note => (
              <li class="flex flex-wrap items-baseline gap-2 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface-raised)] px-3 py-2.5 text-[13px] text-[var(--text)]">
                <span class="shrink-0 font-semibold text-[var(--accent)]">
                  {note.term}
                </span>
                <span>{note.value}</span>
              </li>
            )}
          </For>
        </ul>
      </section>
    </div>
  );
}

function tierHanText(row: TierScoreRow, hanUnit: string): string {
  if (row.hanMin === null) {
    return '—';
  }
  if (row.hanMax === null) {
    return `${String(row.hanMin)}${hanUnit}以上`;
  }
  return row.hanMin === row.hanMax
    ? `${String(row.hanMin)}${hanUnit}`
    : `${String(row.hanMin)}-${String(row.hanMax)}${hanUnit}`;
}

export default ReferencePage;
