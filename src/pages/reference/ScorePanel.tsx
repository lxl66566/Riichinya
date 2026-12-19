/** 点数表 panel: fu × han payments, the tier table and the fu notes. */
import { createMemo, createSignal, For, type JSX, Show } from 'solid-js';

import SegmentedControl, {
  type SegmentedOption,
} from '../../components/ui/SegmentedControl';
import {
  buildFuScoreRows,
  buildTierScoreRows,
  type FuScoreRow,
  type ScoreAmounts,
  type ScoreCell,
  type TierScoreRow,
} from '../../core/score-table';
import type { WinMethod } from '../../core/types';
import { fuScoreNote } from '../../i18n/reference-ja';
import { limitLabel, winMethodLabel } from '../../i18n/terms';
import { useLocale, useMessages } from '../../i18n/use-messages';
import { limitToneClass } from '../calculator/result/limit';

const HAN_COLUMNS: readonly number[] = [1, 2, 3, 4];

export interface ScorePanelProps {
  class?: string;
}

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

function ScorePanel(props: ScorePanelProps): JSX.Element {
  const t = useMessages();
  const locale = useLocale();
  const [dealer, setDealer] = createSignal(false);
  const [winMethod, setWinMethod] = createSignal<WinMethod>('ron');

  const fuRows = buildFuScoreRows();
  const tierRows = buildTierScoreRows();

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

  return (
    <section class={props.class} id="reference-score">
      <h2 class="ref-heading pt-3 text-base font-bold">{t().refPanelScore}</h2>
      <p class="hidden py-1 text-sm font-bold text-black print:block">
        {`${t().refPanelScore}（${dealer() ? t().dealerShort : t().childShort}・${winMethodLabel(winMethod(), locale())}）`}
      </p>
      <div class="ref-filters flex flex-wrap items-center gap-2 py-2">
        <SegmentedControl
          label={t().refDealerGroup}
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
          {row => (
            <li>
              {t().refFuNote(row.fu, fuScoreNote(row.note ?? '', locale()))}
            </li>
          )}
        </For>
        <li>{t().refManganNote}</li>
        <li>{t().refKiriageNote}</li>
        <li>{t().refWindPairNote}</li>
        <li>{t().refKazoeNote}</li>
      </ul>
    </section>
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

export default ScorePanel;
