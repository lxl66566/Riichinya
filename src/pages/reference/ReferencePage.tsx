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
import { limitToneClass } from '../calculator/result/limit';

import './reference.css';

const HAN_COLUMNS: readonly number[] = [1, 2, 3, 4];

const WIDE_SCREEN = '(width >= 48rem)';

type PanelId = 'fu' | 'sanma' | 'score' | 'yaku';

const PANELS: readonly { id: PanelId; label: string }[] = [
  { id: 'score', label: '点数表' },
  { id: 'fu', label: '符' },
  { id: 'yaku', label: '役种表' },
  { id: 'sanma', label: '三麻差异' },
];

interface SegmentOption<T extends string> {
  label: string;
  value: T;
}

/** Short bullets for the rule differences that change a 三麻 score. */
const SANMA_NOTES: readonly { term: string; value: string }[] = [
  { term: '牌数', value: '108张（无2m-8m）' },
  { term: '吃', value: '无吃' },
  { term: '拔北', value: '计宝牌，本身无役' },
  { term: '自摸', value: '两家支付（亲2:子1 每份）' },
  { term: '本场', value: '荣和 +200' },
  { term: '三槓子', value: '2番' },
  { term: '双倍役满', value: '国士・四暗刻・大四喜・纯正九莲' },
];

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
    <div class="ref-page mx-auto w-full max-w-5xl px-3 pb-16">
      <nav aria-label="参考页分区" class="ref-subnav">
        <For each={PANELS}>
          {item => (
            <button
              aria-pressed={panel() === item.id}
              class="ref-subnav-button"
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
        <h2 class="ref-heading">点数表</h2>
        <p class="ref-print-caption">
          {`点数表（${dealer() ? '亲' : '子'}・${winMethod() === 'ron' ? '荣和' : '自摸'}）`}
        </p>
        <div class="ref-filters">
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
          <span class="ref-hint">
            {winMethod() === 'ron'
              ? '荣和：放铳者支付全额'
              : dealer()
                ? '自摸：每家支付'
                : '自摸：子家/亲家'}
          </span>
        </div>

        <table class="ref-table ref-table--fixed">
          <thead>
            <tr>
              <th class="ref-fu-col">符</th>
              <For each={HAN_COLUMNS}>{han => <th>{han}翻</th>}</For>
            </tr>
          </thead>
          <tbody>
            <For each={fuRows}>
              {row => (
                <tr>
                  <th class="ref-fu-col">
                    {row.fu}
                    <Show when={row.note}>
                      <span class="ref-hint">*</span>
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
                              : 'ref-cell ref-cell--empty'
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
              <th class="w-20">名称</th>
              <th class="w-16">翻数</th>
              <th>点数</th>
            </tr>
          </thead>
          <tbody>
            <For each={tierRows}>
              {row => (
                <tr>
                  <th>{TIER_LABELS[row.tier]}</th>
                  <td>{tierHanText(row)}</td>
                  <td class={`ref-cell ${limitToneClass(row.basicPoints)}`}>
                    {amountText(row, winMethod(), dealer())}
                  </td>
                </tr>
              )}
            </For>
          </tbody>
        </table>

        <ul class="ref-notes">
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
        <h2 class="ref-heading">符</h2>
        <table class="ref-table mt-2">
          <thead>
            <tr>
              <th class="w-16">项目</th>
              <th>条</th>
              <th class="w-12">符数</th>
              <th>备注</th>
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
                        <span class="ref-hint"> {rule.term}</span>
                      </td>
                      <td>
                        {rule.fixed ? String(rule.fu) : `+${String(rule.fu)}`}
                      </td>
                      <td class="ref-hint">{rule.note}</td>
                    </tr>
                  )}
                </For>
              )}
            </For>
          </tbody>
        </table>
        <p class="ref-hint pt-2">
          合计向上取整到10符，支付各自向上取整到100点。
        </p>
      </section>

      <section
        class="ref-panel"
        classList={{ 'ref-panel-active': panel() === 'yaku' }}
        id="reference-yaku"
      >
        <h2 class="ref-heading">役种表</h2>
        <div class="ref-search-row">
          <input
            aria-label="筛选役种"
            class="ref-search"
            onInput={event => {
              setQuery(event.currentTarget.value);
            }}
            placeholder="筛选：汉字、日文、英文"
            type="search"
            value={query()}
          />
          <Show when={query() !== ''}>
            <button
              aria-label="清除筛选"
              class="ref-search-clear"
              onClick={() => {
                setQuery('');
              }}
              type="button"
            >
              清除
            </button>
          </Show>
        </div>
        <div class="ref-yaku-head hidden gap-x-3 py-1 md:grid md:grid-cols-[minmax(0,11rem)_2.5rem_2.5rem_minmax(0,1fr)]">
          <span>役名</span>
          <span class="text-center">门前</span>
          <span class="text-center">副露</span>
          <span>说明</span>
        </div>
        <p class="ref-hint pt-1 md:hidden">数字为门前/副露翻数，—为不可</p>
        <For each={yakuGroups()}>
          {entry => (
            <>
              <h3 class="ref-group-heading">
                {YAKU_GROUP_LABELS[entry.group]}
              </h3>
              <For each={entry.rows}>
                {row => {
                  const meta = yakuMeta(row);
                  return (
                    <div class="ref-yaku-row grid grid-cols-[minmax(0,1fr)_2.5rem_2.5rem] gap-x-2 py-1.5 md:grid-cols-[minmax(0,11rem)_2.5rem_2.5rem_minmax(0,1fr)] md:gap-x-3">
                      <div class="flex flex-wrap items-baseline gap-1">
                        <span class="ref-yaku-name">{meta.ja}</span>
                        <Show when={meta.zh !== meta.ja}>
                          <span class="ref-yaku-zh">{meta.zh}</span>
                        </Show>
                        <Show when={row.yakumanMultiplier > 0}>
                          <span
                            class={
                              row.yakumanMultiplier === 2
                                ? 'ref-double-yakuman-badge'
                                : 'ref-yakuman-badge'
                            }
                          >
                            {row.yakumanMultiplier === 2 ? '二倍役满' : '役满'}
                          </span>
                        </Show>
                      </div>
                      <div class="ref-yaku-han text-center">
                        {hanText(row.hanClosed)}
                      </div>
                      <div class="ref-yaku-han text-center">
                        {hanText(row.hanOpen)}
                      </div>
                      <div class="col-span-3 md:col-span-1">
                        <span class="ref-yaku-description">
                          {meta.description}
                        </span>
                        <span class="ref-yaku-stacking">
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

      <section
        class="ref-panel"
        classList={{ 'ref-panel-active': panel() === 'sanma' }}
        id="reference-sanma"
      >
        <h2 class="ref-heading">三麻差异</h2>
        <ul class="ref-note-grid">
          <For each={SANMA_NOTES}>
            {note => (
              <li class="ref-note-card">
                <span class="ref-note-term">{note.term}</span>
                <span>{note.value}</span>
              </li>
            )}
          </For>
        </ul>
      </section>
    </div>
  );
}

function Segmented<T extends string>(props: {
  onChange: (value: T) => void;
  options: readonly SegmentOption<T>[];
  value: T;
}): JSX.Element {
  return (
    <div class="ui-segmented">
      <For each={props.options}>
        {option => (
          <button
            aria-pressed={props.value === option.value}
            class="ui-segmented-item"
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

export default ReferencePage;
