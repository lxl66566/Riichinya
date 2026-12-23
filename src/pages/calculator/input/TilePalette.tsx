import {
  For,
  Show,
  createSignal,
  onCleanup,
  onMount,
  type JSX,
} from 'solid-js';

import { cx } from '../../../components/ui/cx';
import TileView from '../../../components/ui/Tile';
import type { RuleKind, Tile as TileValue } from '../../../core/types';
import { suitName, tileName } from '../../../i18n/terms';
import { useMessages } from '../../../i18n/use-messages';
import { getSettingsStore } from '../../../store/settings';
import { tileBlockText } from './tile-block-text';
import type { TileBlockReason } from './tile-limits';
import {
  ALL_TILES,
  HONOR_TILES,
  SUIT_ROWS,
  SUIT_TILES,
  isTileLegal,
  type Suit,
} from './tiles';

/** Pointer travel before a press counts as a drag. */
const DRAG_SLOP_PX = 8;

export interface PalettePick {
  /** Palette face the pick started from; e.g. the origin of its flight. */
  origin: HTMLElement;
  tile: TileValue;
}

export interface TilePaletteProps {
  /** Renders only the tile rows, e.g. inside a picker dialog. */
  bare?: boolean;
  /** Reason a face cannot be picked, given the faces already picked in this gesture. */
  blocked?: (
    tile: TileValue,
    pending: readonly TileValue[],
  ) => TileBlockReason | undefined;
  buffer?: string;
  /** Transient feedback shown under the rows, e.g. a rejected pick. */
  notice?: string;
  /** Receives the reason when a gesture meets a blocked face. */
  onBlocked?: (reason: TileBlockReason) => void;
  /** Receives the faces of one finished gesture, in the order they were met. */
  onPick: (picks: readonly PalettePick[]) => void;
  rule: RuleKind;
}

interface PaletteHit {
  element: HTMLElement;
  tile: TileValue;
}

interface PaletteTileProps {
  label: string;
  pressed: boolean;
  reason?: TileBlockReason;
  tile: TileValue;
}

interface Swipe {
  /** Vertical intent was detected; the gesture no longer picks or commits. */
  aborted: boolean;
  /** Crossed the horizontal slop; later moves pick faces. */
  armed: boolean;
  /** Face the pointer last visited; each move fills the run from here. */
  cursor: HTMLElement;
  originRow: Element | null;
  picks: Map<TileValue, HTMLElement>;
  pointerId: number;
  startX: number;
  startY: number;
}

/** Palette face under a node or pointer, with the tile it carries. */
function paletteHit(node: EventTarget | null): PaletteHit | undefined {
  if (!(node instanceof Element)) {
    return undefined;
  }
  const element = node.closest<HTMLElement>('[data-palette-tile]');
  if (element === null) {
    return undefined;
  }
  const tile = tileOf(element);
  return tile === undefined ? undefined : { element, tile };
}

function PaletteTile(props: PaletteTileProps): JSX.Element {
  const t = useMessages();
  const reasonText = (): string | undefined =>
    props.reason === undefined ? undefined : tileBlockText(t(), props.reason);
  return (
    <button
      aria-disabled={props.reason !== undefined}
      aria-label={props.label}
      class={cx(
        'shrink-0 rounded-[var(--radius-sm)] border-0 bg-transparent p-0',
        props.reason !== undefined && 'opacity-45',
        props.pressed &&
          '-translate-y-0.5 outline-2 outline-[var(--accent)] outline-offset-2',
      )}
      data-palette-tile=""
      data-palette-value={props.tile}
      title={reasonText()}
      type="button"
    >
      <TileView size="sm" tile={props.tile} />
    </button>
  );
}

/** Faces of one row in layout order, skipping faces the rule hides. */
function rowHits(row: Element | null): readonly PaletteHit[] {
  if (row === null) {
    return [];
  }
  return Array.from(
    row.querySelectorAll<HTMLElement>('[data-palette-tile]'),
  ).flatMap(element => {
    const tile = tileOf(element);
    return tile === undefined ? [] : [{ element, tile }];
  });
}

function tileOf(element: HTMLElement): TileValue | undefined {
  return ALL_TILES.find(entry => entry === element.dataset.paletteValue);
}

/**
 * Always-visible palette: three numbered suits plus honors. A press picks one
 * face; a horizontal drag picks every face of the same row the pointer
 * crosses. Vertical travel aborts the gesture so the page keeps scrolling, and
 * faces enter the hand only when the pointer is released, so one gesture is
 * one undo step.
 */
function TilePalette(props: TilePaletteProps): JSX.Element {
  const settings = getSettingsStore();
  const t = useMessages();
  const [pending, setPending] = createSignal<readonly TileValue[]>([]);
  let swipe: Swipe | undefined;

  const locale = (): 'ja' | 'zh' => settings.value().locale;
  const blockOf = (
    tile: TileValue,
    picked: readonly TileValue[] = [],
  ): TileBlockReason | undefined => {
    if (!isTileLegal(tile, props.rule)) {
      return 'rule';
    }
    return props.blocked?.(tile, picked);
  };
  const commit = (picks: readonly PalettePick[]): void => {
    if (picks.length > 0) {
      props.onPick(picks);
    }
  };
  const notifyBlocked = (reason: TileBlockReason | undefined): boolean => {
    if (reason === undefined) {
      return false;
    }
    props.onBlocked?.(reason);
    return true;
  };
  const syncPending = (): void => {
    setPending(swipe === undefined ? [] : [...swipe.picks.keys()]);
  };
  const clearSwipe = (): void => {
    swipe = undefined;
    setPending([]);
  };
  /** Drops the run but keeps the pointer tracked until it lifts. */
  const abortSwipe = (): void => {
    const active = swipe;
    if (active === undefined) {
      return;
    }
    active.aborted = true;
    active.picks.clear();
    syncPending();
  };
  /**
   * Pointer picks commit on release; their follow-up click carries a click
   * count. Keyboard and assistive activation only fires that click.
   */
  const activate = (event: MouseEvent): void => {
    if (event.detail > 0) {
      return;
    }
    const hit = paletteHit(event.target);
    if (hit !== undefined && !notifyBlocked(blockOf(hit.tile))) {
      commit([{ origin: hit.element, tile: hit.tile }]);
    }
  };
  const startSwipe = (event: PointerEvent): void => {
    if (event.button !== 0) {
      return;
    }
    // A release outside the window can drop the pointerup; a fresh press
    // abandons the stale run instead of being ignored.
    if (swipe !== undefined) {
      clearSwipe();
    }
    const hit = paletteHit(event.target);
    if (hit === undefined) {
      return;
    }
    if (notifyBlocked(blockOf(hit.tile))) {
      return;
    }
    const container = event.currentTarget;
    if (container instanceof Element) {
      container.setPointerCapture(event.pointerId);
    }
    const picks = new Map<TileValue, HTMLElement>();
    picks.set(hit.tile, hit.element);
    swipe = {
      aborted: false,
      armed: false,
      cursor: hit.element,
      originRow: hit.element.parentElement,
      picks,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
    };
    syncPending();
  };
  /**
   * Extends a horizontal run inside the pressed row. Touch pointers keep
   * implicit capture, so the palette hit-tests the moved pointer instead; the
   * run covers every face between consecutive hits.
   */
  const extendSwipe = (event: PointerEvent): void => {
    const active = swipe;
    if (
      active === undefined ||
      active.aborted ||
      event.pointerId !== active.pointerId
    ) {
      return;
    }
    if (event.pointerType === 'mouse' && event.buttons === 0) {
      cancelSwipe(event);
      return;
    }
    const dx = event.clientX - active.startX;
    const dy = event.clientY - active.startY;
    if (!active.armed) {
      if (Math.hypot(dx, dy) < DRAG_SLOP_PX) {
        return;
      }
      if (Math.abs(dy) >= Math.abs(dx)) {
        abortSwipe();
        return;
      }
      active.armed = true;
    } else if (Math.abs(dy) >= Math.abs(dx)) {
      abortSwipe();
      return;
    }
    const hit = paletteHit(
      document.elementFromPoint(event.clientX, event.clientY),
    );
    if (hit === undefined || hit.element.parentElement !== active.originRow) {
      return;
    }
    const row = rowHits(active.originRow);
    const from = row.findIndex(entry => entry.element === active.cursor);
    const to = row.findIndex(entry => entry.element === hit.element);
    if (from < 0 || to < 0) {
      return;
    }
    active.cursor = hit.element;
    const step = to > from ? 1 : -1;
    let changed = false;
    // Fast drags skip intermediate pointer events, so every face between the
    // last visit and this one joins the run.
    for (let index = from + step; index !== to + step; index += step) {
      const entry = row[index];
      if (entry === undefined || active.picks.has(entry.tile)) {
        continue;
      }
      if (notifyBlocked(blockOf(entry.tile, [...active.picks.keys()]))) {
        continue;
      }
      active.picks.set(entry.tile, entry.element);
      changed = true;
    }
    if (changed) {
      syncPending();
    }
  };
  const finishSwipe = (event: PointerEvent): void => {
    const active = swipe;
    if (active === undefined || event.pointerId !== active.pointerId) {
      return;
    }
    clearSwipe();
    if (active.aborted) {
      return;
    }
    commit(
      [...active.picks.entries()].map(([tile, origin]) => ({ origin, tile })),
    );
  };
  const cancelSwipe = (event: PointerEvent): void => {
    const active = swipe;
    if (active === undefined || event.pointerId !== active.pointerId) {
      return;
    }
    clearSwipe();
  };
  /** Capture loss without a pointerup (e.g. a cancelled pointer) drops the run. */
  const lostSwipe = (event: PointerEvent): void => {
    cancelSwipe(event);
  };
  /** Tiles the current rule never uses are hidden rather than disabled. */
  const suitTiles = (suit: Suit): readonly TileValue[] =>
    SUIT_TILES[suit].filter(tile => isTileLegal(tile, props.rule));

  onMount(() => {
    window.addEventListener('blur', clearSwipe);
    window.addEventListener('pointerup', finishSwipe);
    window.addEventListener('pointercancel', cancelSwipe);
  });
  onCleanup(() => {
    window.removeEventListener('blur', clearSwipe);
    window.removeEventListener('pointerup', finishSwipe);
    window.removeEventListener('pointercancel', cancelSwipe);
  });

  const rows = (): JSX.Element => (
    <div class="flex flex-col gap-1">
      <div
        // Vertical pans still scroll the page; only sideways drags pick faces.
        class="flex [touch-action:pan-y_pinch-zoom] flex-col gap-1"
        data-calc-palette=""
        onClick={activate}
        onLostPointerCapture={lostSwipe}
        onPointerDown={startSwipe}
        onPointerMove={extendSwipe}
      >
        <For each={SUIT_ROWS}>
          {suit => (
            <div class="flex items-center gap-0.5">
              <span class="w-3 shrink-0 text-center text-xs text-[var(--text-muted)]">
                {suitName(suit, locale())}
              </span>
              <For each={suitTiles(suit)}>
                {tile => (
                  <PaletteTile
                    label={tileName(tile, locale())}
                    pressed={pending().includes(tile)}
                    reason={blockOf(tile)}
                    tile={tile}
                  />
                )}
              </For>
            </div>
          )}
        </For>

        <div class="flex items-center gap-0.5">
          <span class="w-3 shrink-0 text-center text-xs text-[var(--text-muted)]">
            字
          </span>
          <For each={HONOR_TILES}>
            {tile => (
              <PaletteTile
                label={tileName(tile, locale())}
                pressed={pending().includes(tile)}
                reason={blockOf(tile)}
                tile={tile}
              />
            )}
          </For>
        </div>
      </div>
      <Show when={props.notice}>
        {notice => (
          <p class="m-0 text-xs text-[var(--danger)]" role="status">
            {notice()}
          </p>
        )}
      </Show>
    </div>
  );

  return (
    <Show fallback={rows()} when={!props.bare}>
      <section
        aria-label={t().palette}
        class="flex flex-col gap-2 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface-raised)] p-2"
      >
        <div class="flex min-h-6 items-center gap-2">
          <span class="text-xs font-semibold text-[var(--text-muted)]">
            {t().palette}
          </span>
          <Show when={props.buffer}>
            <span class="rounded-[var(--radius-sm)] bg-[var(--surface-sunken)] px-1.5 font-mono text-xs text-[var(--accent)]">
              {props.buffer}
            </span>
          </Show>
        </div>

        {rows()}
      </section>
    </Show>
  );
}

export default TilePalette;
