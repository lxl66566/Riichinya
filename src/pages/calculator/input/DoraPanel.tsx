import { For, Show, type JSX } from 'solid-js';

import TileView from '../../../components/ui/Tile';
import type { HandInput, Tile as TileValue } from '../../../core/types';
import { useMessages } from '../../../i18n/use-messages';
import {
  MAX_DORA_INDICATORS,
  type IndicatorSlot,
  akaDoraCount,
  indicatorSlotTiles,
} from './hand';

export interface DoraPanelProps {
  disabled?: boolean;
  onClear: (slot: IndicatorSlot, index: number) => void;
  onPick: (slot: IndicatorSlot, index: number) => void;
  value: HandInput;
}

interface DoraRowProps extends Omit<DoraPanelProps, 'value'> {
  slot: IndicatorSlot;
  tiles: readonly TileValue[];
}

/** 表/裏 dora indicators; 赤ドラ and 抜き北 are derived from the entered tiles. */
function DoraPanel(props: DoraPanelProps): JSX.Element {
  const t = useMessages();
  return (
    <section
      aria-label={t().doraPanelTitle}
      class="flex flex-col gap-2 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface-raised)] p-3"
    >
      <div class="flex flex-wrap items-center gap-2">
        <h2 class="m-0 text-sm font-semibold">{t().doraPanelTitle}</h2>
        <span class="text-xs text-[var(--text-muted)]">
          {t().doraSummary(
            props.value.doraIndicators.length,
            props.value.uraIndicators.length,
            akaDoraCount(props.value),
          )}
        </span>
      </div>
      <DoraRow
        disabled={props.disabled}
        onClear={props.onClear}
        onPick={props.onPick}
        slot="dora"
        tiles={indicatorSlotTiles(props.value, 'dora')}
      />
      <DoraRow
        disabled={props.disabled}
        onClear={props.onClear}
        onPick={props.onPick}
        slot="ura"
        tiles={indicatorSlotTiles(props.value, 'ura')}
      />
      <p class="m-0 text-xs text-[var(--text-muted)]">{t().doraPanelNote}</p>
    </section>
  );
}

function DoraRow(props: DoraRowProps): JSX.Element {
  const t = useMessages();
  const row = (): string => t().doraRow(props.slot);
  return (
    <div class="flex flex-wrap items-center gap-1">
      <span class="w-6 shrink-0 text-center text-xs text-[var(--text-muted)]">
        {row()}
      </span>
      <For each={props.tiles}>
        {(tile, index) => (
          <div class="flex items-center gap-0.5">
            <button
              aria-label={t().doraRowChange(row())}
              class="rounded-[var(--radius-sm)] border-0 bg-transparent p-0"
              disabled={props.disabled ?? false}
              onClick={() => {
                props.onPick(props.slot, index());
              }}
              type="button"
            >
              <TileView size="sm" tile={tile} />
            </button>
            <button
              aria-label={t().doraRowRemove}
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
      </For>
      <Show when={props.tiles.length < MAX_DORA_INDICATORS}>
        <button
          aria-label={t().doraRowAdd(row())}
          class="h-[var(--tile-h-sm)] w-[var(--tile-w-sm)] rounded-[var(--radius-sm)] border border-dashed border-[var(--border-strong)] bg-transparent"
          disabled={props.disabled ?? false}
          onClick={() => {
            props.onPick(props.slot, props.tiles.length);
          }}
          type="button"
        />
      </Show>
    </div>
  );
}

export default DoraPanel;
