import { For, Show, type JSX } from 'solid-js';

import type { HandInput, Tile as TileValue } from '../../../core/types';
import {
  MAX_DORA_INDICATORS,
  type IndicatorSlot,
  akaDoraCount,
  indicatorSlotTiles,
} from './hand';
import { TileView } from './TileView';

export interface DoraPanelProps {
  disabled?: boolean;
  onClear: (slot: IndicatorSlot, index: number) => void;
  onPick: (slot: IndicatorSlot, index: number) => void;
  value: HandInput;
}

interface DoraRowProps extends Omit<DoraPanelProps, 'value'> {
  label: string;
  slot: IndicatorSlot;
  tiles: readonly TileValue[];
}

/** 表/裏 dora indicators behind a collapsible summary; 赤ドラ is derived. */
function DoraPanel(props: DoraPanelProps): JSX.Element {
  return (
    <details class="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface-raised)] p-3">
      <summary class="cursor-pointer text-sm font-semibold">
        ドラ表示牌
        <span class="ml-2 text-xs font-normal text-[var(--text-muted)]">
          表 {props.value.doraIndicators.length}/{MAX_DORA_INDICATORS} · 裏{' '}
          {props.value.uraIndicators.length}/{MAX_DORA_INDICATORS} · 赤ドラ{' '}
          {akaDoraCount(props.value)}
        </span>
      </summary>
      <div class="flex flex-col gap-2 pt-2">
        <DoraRow
          disabled={props.disabled}
          label="表"
          onClear={props.onClear}
          onPick={props.onPick}
          slot="dora"
          tiles={indicatorSlotTiles(props.value, 'dora')}
        />
        <DoraRow
          disabled={props.disabled}
          label="裏"
          onClear={props.onClear}
          onPick={props.onPick}
          slot="ura"
          tiles={indicatorSlotTiles(props.value, 'ura')}
        />
        <p class="m-0 text-xs text-[var(--text-muted)]">
          赤ドラ数与抜き北由输入自动统计，无需单独选择。
        </p>
      </div>
    </details>
  );
}

function DoraRow(props: DoraRowProps): JSX.Element {
  const openIndex = (index: number): number =>
    Math.min(index, props.tiles.length);
  return (
    <div class="flex items-center gap-0.5">
      <span class="w-6 shrink-0 text-center text-xs text-[var(--text-muted)]">
        {props.label}
      </span>
      <For each={Array.from({ length: MAX_DORA_INDICATORS })}>
        {(_, index) => (
          <div class="flex items-center gap-0.5">
            <Show
              fallback={
                <button
                  aria-label={`添加${props.label}ドラ表示牌`}
                  class="h-[var(--tile-h-sm)] w-[var(--tile-w-sm)] rounded-[var(--radius-sm)] border border-dashed border-[var(--border-strong)] bg-transparent"
                  disabled={props.disabled ?? false}
                  onClick={() => {
                    props.onPick(props.slot, openIndex(index()));
                  }}
                  type="button"
                />
              }
              when={props.tiles[index()]}
            >
              {tile => (
                <div class="flex items-center gap-0.5">
                  <button
                    aria-label={`更换${props.label}ドラ表示牌`}
                    class="rounded-[var(--radius-sm)] border-0 bg-transparent p-0"
                    disabled={props.disabled ?? false}
                    onClick={() => {
                      props.onPick(props.slot, index());
                    }}
                    type="button"
                  >
                    <TileView size="sm" tile={tile()} />
                  </button>
                  <button
                    aria-label="删除表示牌"
                    class="calc-target h-4 w-4 rounded-[var(--radius-pill)] border-0 bg-[var(--surface-sunken)] text-xs leading-none text-[var(--text-muted)]"
                    disabled={props.disabled ?? false}
                    onClick={() => {
                      props.onClear(props.slot, index());
                    }}
                    type="button"
                  >
                    ×
                  </button>
                </div>
              )}
            </Show>
          </div>
        )}
      </For>
    </div>
  );
}

export default DoraPanel;
