import { createMemo, createSignal, For, type JSX, Show } from 'solid-js';

import { FU_SECTIONS } from '../../core/fu-table';
import {
  buildFuScoreRows,
  buildTierScoreRows,
  type FuScoreRow,
  type ScoreAmounts,
  type ScoreCell,
  type TierScoreRow,
  TIER_LABELS,
} from '../../core/score-table';
import type { WinMethod } from '../../core/types';
import {
  YAKU_GROUPS,
  YAKU_GROUP_LABELS,
  YAKU_ROWS,
  type YakuRow,
  yakuMeta,
} from '../../core/yaku-catalog';

/*
 * Mobile shows one panel at a time behind the sub-nav; wide screens and print
 * show all three, so printing drops the tabs instead of the content.
 */
const PANEL_STYLES = `
@media print {
  @page { size: A4; margin: 12mm; }
  .ref-panel { display: block !important; }
}
.ref-panel { display: none; }
.ref-panel-active { display: block; }
@media (width >= 48rem) {
  .ref-panel { display: block; }
}
`;

const HAN_COLUMNS: readonly number[] = [1, 2, 3, 4];

const WIDE_SCREEN = '(width >= 48rem)';

const SEGMENT_BASE = 'px-3 py-1 text-sm transition-colors';

type PanelId = 'fu' | 'score' | 'yaku';

const PANELS: readonly { id: PanelId; label: string }[] = [
  { id: 'score', label: '点数表' },
  { id: 'fu', label: '符' },
  { id: 'yaku', label: '役种表' },
];

interface SegmentOption<T extends string> {
  label: string;
  value: T;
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

function hanText(value: null | number): string {
  return value === null ? '—' : String(value);
}

function ReferencePage(): JSX.Element {
  const [panel, setPanel] = createSignal<PanelId>('score');
  const [dealer, setDealer] = createSignal(false);
  const [winMethod, setWinMethod] = createSignal<WinMethod>('ron');
  const [query, setQuery] = createSignal('');

  const fuRows = buildFuScoreRows();
  const tierRows = buildTierScoreRows();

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
    <div class="bg-white text-neutral-900">
      <style>{PANEL_STYLES}</style>
      <div class="mx-auto w-full max-w-5xl px-3 pb-16">
        <nav class="sticky top-0 z-10 flex gap-1 bg-white/95 py-2 backdrop-blur print:hidden">
          <For each={PANELS}>
            {item => (
              <button
                aria-pressed={panel() === item.id}
                class="rounded px-3 py-1.5 text-sm"
                classList={{
                  'bg-neutral-900 text-white': panel() === item.id,
                  'text-neutral-600 hover:bg-neutral-100': panel() !== item.id,
                }}
                onClick={() => {
                  selectPanel(item.id);
                }}
                type="button"
              >
                {item.label}
              </button>
            )}
          </For>
        </nav>

        <section
          class="ref-panel"
          classList={{ 'ref-panel-active': panel() === 'score' }}
          id="reference-score"
        >
          <h2 class="pt-3 text-base font-bold">点数表</h2>
          <div class="flex flex-wrap items-center gap-2 py-2 print:hidden">
            <Segmented
              onChange={value => {
                setDealer(value === 'dealer');
              }}
              options={[
                { label: '子', value: 'child' },
                { label: '亲', value: 'dealer' },
              ]}
              value={dealer() ? 'dealer' : 'child'}
            />
            <Segmented
              onChange={value => {
                setWinMethod(value);
              }}
              options={[
                { label: '荣和', value: 'ron' },
                { label: '自摸', value: 'tsumo' },
              ]}
              value={winMethod()}
            />
            <span class="text-xs text-neutral-500">
              {winMethod() === 'ron'
                ? '荣和：放铳者支付全额'
                : dealer()
                  ? '自摸：每家支付'
                  : '自摸：子家/亲家'}
            </span>
          </div>

          <table class="w-full table-fixed border-collapse text-center text-xs sm:text-sm">
            <thead>
              <tr>
                <th class="w-14 border border-neutral-200 bg-neutral-100 py-1">
                  符
                </th>
                <For each={HAN_COLUMNS}>
                  {han => (
                    <th class="border border-neutral-200 bg-neutral-100 py-1">
                      {han}翻
                    </th>
                  )}
                </For>
              </tr>
            </thead>
            <tbody>
              <For each={fuRows}>
                {row => (
                  <tr>
                    <th class="border border-neutral-200 py-1 font-normal">
                      {row.fu}
                      <Show when={row.note}>
                        <span class="align-super text-[9px] text-neutral-500">
                          *
                        </span>
                      </Show>
                    </th>
                    <For each={HAN_COLUMNS}>
                      {han => {
                        const cell = cellOf(row, han);
                        return (
                          <td
                            class={`border border-neutral-200 py-1 ${cell ? toneClass(cell.basicPoints) : 'text-neutral-300'}`}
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

          <table class="mt-3 w-full border-collapse text-xs sm:text-sm">
            <thead>
              <tr>
                <th class="w-20 border border-neutral-200 bg-neutral-100 py-1">
                  名称
                </th>
                <th class="w-16 border border-neutral-200 bg-neutral-100 py-1">
                  翻数
                </th>
                <th class="border border-neutral-200 bg-neutral-100 py-1">
                  点数
                </th>
              </tr>
            </thead>
            <tbody>
              <For each={tierRows}>
                {row => (
                  <tr>
                    <th class="border border-neutral-200 py-1 font-normal">
                      {TIER_LABELS[row.tier]}
                    </th>
                    <td class="border border-neutral-200 py-1 text-center">
                      {tierHanText(row)}
                    </td>
                    <td
                      class={`border border-neutral-200 py-1 text-center ${toneClass(row.basicPoints)}`}
                    >
                      {amountText(row, winMethod(), dealer())}
                    </td>
                  </tr>
                )}
              </For>
            </tbody>
          </table>

          <ul class="space-y-1 pt-3 text-xs text-neutral-500">
            <For each={fuRows.filter(row => row.note !== undefined)}>
              {row => (
                <li>
                  * {row.fu}符：{row.note}
                </li>
              )}
            </For>
            <li>* 4翻40符、3翻70符以上按满贯封顶，表内已计入。</li>
            <li>* 切り上げ満貫不采用：30符4翻7700、60符3翻11600。</li>
            <li>* 连风牌（场风与自风相同）雀头按4符计。</li>
            <li>* 数え役满：13翻以上按役满结算，不与役满叠加。</li>
          </ul>
        </section>

        <section
          class="ref-panel"
          classList={{ 'ref-panel-active': panel() === 'fu' }}
          id="reference-fu"
        >
          <h2 class="pt-3 text-base font-bold">符</h2>
          <table class="mt-2 w-full border-collapse text-xs sm:text-sm">
            <thead>
              <tr>
                <th class="w-16 border border-neutral-200 bg-neutral-100 py-1">
                  项目
                </th>
                <th class="border border-neutral-200 bg-neutral-100 py-1">
                  条
                </th>
                <th class="w-12 border border-neutral-200 bg-neutral-100 py-1">
                  符数
                </th>
                <th class="border border-neutral-200 bg-neutral-100 py-1">
                  备注
                </th>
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
                            class="border border-neutral-200 bg-neutral-50 py-1 align-middle font-normal"
                            rowSpan={section.rows.length}
                          >
                            {section.label}
                          </th>
                        </Show>
                        <td class="border border-neutral-200 py-1">
                          {rule.label}
                          <span class="ml-1 text-[10px] text-neutral-400">
                            {rule.term}
                          </span>
                        </td>
                        <td class="border border-neutral-200 py-1 text-center">
                          {rule.fixed ? String(rule.fu) : `+${String(rule.fu)}`}
                        </td>
                        <td class="border border-neutral-200 py-1 text-neutral-500">
                          {rule.note}
                        </td>
                      </tr>
                    )}
                  </For>
                )}
              </For>
            </tbody>
          </table>
          <p class="pt-2 text-xs text-neutral-500">
            合计向上取整到10符，支付各自向上取整到100点。
          </p>
        </section>

        <section
          class="ref-panel"
          classList={{ 'ref-panel-active': panel() === 'yaku' }}
          id="reference-yaku"
        >
          <h2 class="pt-3 text-base font-bold">役种表</h2>
          <input
            class="mt-2 w-full rounded border border-neutral-300 px-2 py-1 text-sm print:hidden"
            onInput={event => {
              setQuery(event.currentTarget.value);
            }}
            placeholder="筛选：汉字、日文、英文"
            type="search"
            value={query()}
          />
          <div class="hidden gap-x-3 border-b border-neutral-300 py-1 text-xs text-neutral-500 md:grid md:grid-cols-[minmax(0,11rem)_2.5rem_2.5rem_minmax(0,1fr)]">
            <span>役名</span>
            <span class="text-center">门前</span>
            <span class="text-center">副露</span>
            <span>说明</span>
          </div>
          <p class="pt-1 text-xs text-neutral-400 md:hidden">
            数字为门前/副露翻数，—为不可
          </p>
          <For each={yakuGroups()}>
            {entry => (
              <>
                <h3 class="pt-3 text-sm font-bold text-neutral-700">
                  {YAKU_GROUP_LABELS[entry.group]}
                </h3>
                <For each={entry.rows}>
                  {row => {
                    const meta = yakuMeta(row);
                    return (
                      <div class="grid grid-cols-[minmax(0,1fr)_2.5rem_2.5rem] gap-x-2 border-b border-neutral-100 py-1.5 md:grid-cols-[minmax(0,11rem)_2.5rem_2.5rem_minmax(0,1fr)] md:gap-x-3">
                        <div class="flex flex-wrap items-baseline gap-1">
                          <span class="text-sm font-medium">{meta.ja}</span>
                          <span class="text-xs text-neutral-500">
                            {meta.zh}
                          </span>
                          <Show when={row.yakumanMultiplier > 0}>
                            <span
                              class={`rounded px-1 text-[10px] text-white ${row.yakumanMultiplier === 2 ? 'bg-red-700' : 'bg-purple-700'}`}
                            >
                              {row.yakumanMultiplier === 2
                                ? '二倍役满'
                                : '役满'}
                            </span>
                          </Show>
                        </div>
                        <div class="text-center text-xs text-neutral-600">
                          {hanText(row.hanClosed)}
                        </div>
                        <div class="text-center text-xs text-neutral-600">
                          {hanText(row.hanOpen)}
                        </div>
                        <div class="col-span-3 text-xs md:col-span-1">
                          <span class="text-neutral-600">
                            {meta.description}
                          </span>
                          <span class="text-neutral-400">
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
      </div>
    </div>
  );
}

function Segmented<T extends string>(props: {
  onChange: (value: T) => void;
  options: readonly SegmentOption<T>[];
  value: T;
}): JSX.Element {
  return (
    <div class="inline-flex overflow-hidden rounded border border-neutral-300">
      <For each={props.options}>
        {option => (
          <button
            aria-pressed={props.value === option.value}
            class={SEGMENT_BASE}
            classList={{
              'bg-neutral-900 text-white': props.value === option.value,
              'text-neutral-600 hover:bg-neutral-100':
                props.value !== option.value,
            }}
            onClick={() => {
              props.onChange(option.value);
            }}
            type="button"
          >
            {option.label}
          </button>
        )}
      </For>
    </div>
  );
}

function tierHanText(row: TierScoreRow): string {
  if (row.hanMin === null) {
    return '—';
  }
  if (row.hanMax === null) {
    return `${String(row.hanMin)}翻以上`;
  }
  return row.hanMin === row.hanMax
    ? `${String(row.hanMin)}翻`
    : `${String(row.hanMin)}-${String(row.hanMax)}翻`;
}

/** Limit colour ramp shared by every score on the page. */
function toneClass(basicPoints: number): string {
  if (basicPoints >= 8000) {
    return 'bg-purple-100 text-purple-900';
  }
  if (basicPoints >= 6000) {
    return 'bg-red-100 text-red-900';
  }
  if (basicPoints >= 4000) {
    return 'bg-orange-100 text-orange-900';
  }
  if (basicPoints >= 3000) {
    return 'bg-green-100 text-green-900';
  }
  if (basicPoints >= 2000) {
    return 'bg-blue-100 text-blue-900';
  }
  return 'bg-white text-neutral-800';
}

export default ReferencePage;
