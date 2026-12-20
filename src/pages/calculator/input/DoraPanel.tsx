import {
  For,
  Show,
  createEffect,
  createSignal,
  onCleanup,
  onMount,
  type JSX,
} from 'solid-js';

import TileView from '../../../components/ui/Tile';
import type { HandInput, Tile as TileValue } from '../../../core/types';
import { useMessages } from '../../../i18n/use-messages';
import { akaDoraCount } from './red-fives';
import {
  type IndicatorSlot,
  type TileBlockReason,
  appendIndicators,
  indicatorBlockReason,
  indicatorSlotTiles,
  MAX_DORA_INDICATORS,
} from './tile-limits';
import TilePalette, { type PalettePick } from './TilePalette';

export interface DoraPanelProps {
  onClear: (slot: IndicatorSlot, index: number) => void;
  /** Writes indicators and returns how many faces were accepted. */
  onSetIndicators: (
    slot: IndicatorSlot,
    index: number,
    tiles: readonly TileValue[],
  ) => number;
  value: HandInput;
}

interface DoraPick {
  /** Button that opened the picker; the anchor and the focus return target. */
  anchor: HTMLElement;
  append: boolean;
  index: number;
  slot: IndicatorSlot;
}

interface DoraRowProps {
  onClear: (slot: IndicatorSlot, index: number) => void;
  onOpenPicker: (
    slot: IndicatorSlot,
    index: number,
    anchor: HTMLElement,
    append: boolean,
  ) => void;
  slot: IndicatorSlot;
  tiles: readonly TileValue[];
}

/** 表/裏 dora indicators; 赤ドラ and 抜き北 are derived from the entered tiles. */
function DoraPanel(props: DoraPanelProps): JSX.Element {
  const t = useMessages();
  const [pick, setPick] = createSignal<DoraPick | null>(null);
  let panelElement: HTMLElement | undefined;
  let pickerElement: HTMLDivElement | undefined;

  const pickerTitle = (): string => {
    const request = pick();
    if (request === null) {
      return '';
    }
    const row = t().doraRow(request.slot);
    return request.append ? t().doraRowAdd(row) : t().doraRowChange(row);
  };
  const blocked = (
    tile: TileValue,
    pending: readonly TileValue[],
  ): TileBlockReason | undefined => {
    const request = pick();
    if (request === null) {
      return 'rule';
    }
    if (!request.append) {
      return indicatorBlockReason(
        props.value,
        request.slot,
        request.index,
        tile,
      );
    }
    // Pending faces of this gesture fill the following slots first.
    const preview = appendIndicators(
      props.value,
      request.slot,
      request.index,
      pending,
    );
    return indicatorBlockReason(
      preview.next,
      request.slot,
      request.index + preview.accepted,
      tile,
    );
  };
  const handlePick = (picks: readonly PalettePick[]): void => {
    const request = pick();
    if (request === null) {
      return;
    }
    const tiles = picks.map(entry => entry.tile);
    if (!request.append) {
      const tile = tiles[0];
      if (tile !== undefined) {
        props.onSetIndicators(request.slot, request.index, [tile]);
      }
      return;
    }
    // One gesture fills the following slots so a run costs one pick.
    const offered = tiles.slice(0, MAX_DORA_INDICATORS - request.index);
    if (offered.length === 0) {
      return;
    }
    const accepted = props.onSetIndicators(
      request.slot,
      request.index,
      offered,
    );
    if (accepted === 0) {
      return;
    }
    const next = Math.min(request.index + accepted, MAX_DORA_INDICATORS);
    if (next >= MAX_DORA_INDICATORS) {
      closePicker();
      return;
    }
    setPick({ ...request, index: next });
  };
  const focusPicker = (): void => {
    const box = pickerElement;
    if (box === undefined) {
      return;
    }
    const target =
      box.querySelector<HTMLButtonElement>(
        '[data-palette-tile]:not([aria-disabled="true"])',
      ) ?? box.querySelector<HTMLButtonElement>('button');
    target?.focus();
  };
  const closePicker = (restoreFocus = true): void => {
    const request = pick();
    if (request === null) {
      return;
    }
    setPick(null);
    if (restoreFocus && request.anchor.isConnected) {
      request.anchor.focus();
    }
  };
  const closeOnEscape = (event: KeyboardEvent): void => {
    if (event.key === 'Escape') {
      closePicker();
    }
  };
  const closeOnOutside = (event: PointerEvent): void => {
    const request = pick();
    const target = event.target;
    const trigger = target instanceof Element ? target.closest('button') : null;
    if (
      request === null ||
      !(target instanceof Node) ||
      pickerElement?.contains(target) === true ||
      (trigger !== null && request.anchor.contains(trigger))
    ) {
      return;
    }
    closePicker(false);
  };

  /** Anchors the picker beside the button that opened it. */
  const placePicker = (): void => {
    const request = pick();
    const panel = panelElement;
    const box = pickerElement;
    if (request === null || !panel || !box) {
      return;
    }
    const panelRect = panel.getBoundingClientRect();
    const anchorRect = request.anchor.getBoundingClientRect();
    const width = box.offsetWidth;
    const height = box.offsetHeight;
    const left = Math.min(
      Math.max(anchorRect.left - panelRect.left, 0),
      Math.max(0, panel.clientWidth - width),
    );
    const top =
      anchorRect.top - height - 6 >= 8
        ? anchorRect.top - panelRect.top - height - 6
        : anchorRect.bottom - panelRect.top + 6;
    box.style.left = `${String(left)}px`;
    box.style.top = `${String(top)}px`;
  };

  createEffect(() => {
    // The picker width follows its title, so re-anchor after a language switch.
    const title = pickerTitle();
    placePicker();
    return title;
  });
  createEffect((wasOpen: boolean) => {
    const isOpen = pick() !== null;
    if (isOpen && !wasOpen) {
      focusPicker();
    }
    return isOpen;
  }, false);
  // Content-size changes (font loading, wrapped controls) move the anchor too.
  createEffect(() => {
    if (pick() === null) {
      return;
    }
    const box = pickerElement;
    const panel = panelElement;
    if (box === undefined) {
      return;
    }
    const observer = new ResizeObserver(placePicker);
    observer.observe(box);
    if (panel !== undefined) {
      observer.observe(panel);
    }
    onCleanup(() => {
      observer.disconnect();
    });
  });

  onMount(() => {
    window.addEventListener('resize', placePicker);
    window.addEventListener('keydown', closeOnEscape);
    document.addEventListener('pointerdown', closeOnOutside);
  });
  onCleanup(() => {
    window.removeEventListener('resize', placePicker);
    window.removeEventListener('keydown', closeOnEscape);
    document.removeEventListener('pointerdown', closeOnOutside);
  });

  return (
    <section
      aria-label={t().doraPanelTitle}
      class="relative flex flex-col gap-2 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface-raised)] p-3"
      ref={node => {
        panelElement = node;
      }}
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
        onClear={(slot, index) => {
          closePicker(false);
          props.onClear(slot, index);
        }}
        onOpenPicker={(slot, index, anchor, append) => {
          setPick({ anchor, append, index, slot });
        }}
        slot="dora"
        tiles={indicatorSlotTiles(props.value, 'dora')}
      />
      <DoraRow
        onClear={(slot, index) => {
          closePicker(false);
          props.onClear(slot, index);
        }}
        onOpenPicker={(slot, index, anchor, append) => {
          setPick({ anchor, append, index, slot });
        }}
        slot="ura"
        tiles={indicatorSlotTiles(props.value, 'ura')}
      />
      <p class="m-0 text-xs text-[var(--text-muted)]">{t().doraPanelNote}</p>

      <Show when={pick()}>
        <div
          aria-label={pickerTitle()}
          aria-modal="false"
          class="absolute z-15 flex max-w-[calc(100vw-24px)] flex-col gap-1.5 rounded-[var(--radius-md)] border border-[var(--accent)] bg-[var(--surface-raised)] p-2 shadow-[var(--shadow-md)] [--tile-h-sm:calc(var(--tile-w-sm)*1.375)] [--tile-w-sm:clamp(24px,calc((100vw-120px)/9),40px)]"
          ref={node => {
            pickerElement = node;
          }}
          role="dialog"
        >
          <div class="flex items-center gap-2 text-xs font-semibold">
            <span>{pickerTitle()}</span>
            <button
              aria-label={t().close}
              class="ms-auto inline-flex h-6 w-6 items-center justify-center rounded-[var(--radius-pill)] border-0 bg-[var(--surface-sunken)] text-sm leading-none text-[var(--text-muted)]"
              onClick={() => {
                closePicker();
              }}
              type="button"
            >
              ×
            </button>
          </div>
          <TilePalette
            bare
            blocked={blocked}
            onPick={handlePick}
            rule={props.value.rule}
          />
        </div>
      </Show>
    </section>
  );
}

function DoraRow(props: DoraRowProps): JSX.Element {
  const t = useMessages();
  const row = (): string => t().doraRow(props.slot);
  return (
    <div class="flex flex-wrap items-center gap-1" data-dora-row={props.slot}>
      <span class="w-6 shrink-0 text-center text-xs text-[var(--text-muted)]">
        {row()}
      </span>
      <For each={props.tiles}>
        {(tile, index) => (
          <div class="flex items-center gap-0.5">
            <button
              aria-label={t().doraRowChange(row())}
              class="rounded-[var(--radius-sm)] border-0 bg-transparent p-0"
              onClick={event => {
                props.onOpenPicker(
                  props.slot,
                  index(),
                  event.currentTarget,
                  false,
                );
              }}
              type="button"
            >
              <TileView size="sm" tile={tile} />
            </button>
            <button
              aria-label={t().doraRowRemove}
              class="calc-target h-4 w-4 rounded-[var(--radius-pill)] border-0 bg-[var(--surface-sunken)] text-xs leading-none text-[var(--text-muted)]"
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
          class="inline-flex h-[var(--tile-h-sm)] w-[var(--tile-w-sm)] shrink-0 items-center justify-center rounded-[var(--radius-sm)] border border-dashed border-[var(--border-strong)] bg-transparent text-xl leading-none font-semibold text-[var(--text-muted)] [&:hover:not(:disabled)]:border-[var(--accent)] [&:hover:not(:disabled)]:text-[var(--accent)]"
          onClick={event => {
            props.onOpenPicker(
              props.slot,
              props.tiles.length,
              event.currentTarget,
              true,
            );
          }}
          title={t().doraRowAdd(row())}
          type="button"
        >
          +
        </button>
      </Show>
    </div>
  );
}

export default DoraPanel;
