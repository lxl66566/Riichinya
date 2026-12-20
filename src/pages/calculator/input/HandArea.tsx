import {
  For,
  Show,
  createEffect,
  createMemo,
  createSignal,
  createUniqueId,
  onCleanup,
  onMount,
  type JSX,
} from 'solid-js';

import { cx } from '../../../components/ui/cx';
import TileView from '../../../components/ui/Tile';
import type { Direction, HandInput, MeldKind, Tile } from '../../../core/types';
import { tileName } from '../../../i18n/terms';
import { useMessages } from '../../../i18n/use-messages';
import { getSettingsStore } from '../../../store/settings';
import { isWinningTileSet } from './hand-state';
import HandSelectionBar from './HandSelectionBar';
import { MeldGroup } from './MeldEditor';

export interface HandAreaProps {
  onChangeMeldFrom: (index: number, from: Direction) => void;
  onClearWinning: () => void;
  onMakeMeld: (kind: MeldKind, indexes: readonly number[]) => void;
  onMarkWinning: (index: number) => void;
  onRemoveMeld: (index: number) => void;
  onRemoveSelection: (indexes: readonly number[]) => void;
  onToggleRed: (indexes: readonly number[]) => void;
  onTray?: (tray: HTMLDivElement | undefined) => void;
  status?: HandStatus;
  value: HandInput;
}

/** Draft problems joined for the row; the disclosure lists every one. */
export interface HandStatus {
  error: boolean;
  message: string;
  problems: readonly string[];
}

interface SelectableTileProps {
  index: number;
  locale: 'ja' | 'zh';
  onTap: (index: number) => void;
  pressed: boolean;
  selected: boolean;
  tile: Tile;
}

interface TrayGesture {
  /** Vertical intent was detected; the gesture no longer picks. */
  aborted: boolean;
  anchor: number;
  /** Selection before the press, restored when a drag is aborted. */
  before: readonly number[];
  dragging: boolean;
  pointerId: number;
  startX: number;
  startY: number;
}

/** Pointer travel before a press counts as a drag. */
const DRAG_SLOP_PX = 8;

/**
 * All entered tiles in one tray: the concealed hand, the winning tile and the
 * melds built from it. Tiles are toggled by tapping or picked as a range by
 * dragging horizontally; the floating action bar turns the pick into a meld or
 * the winning tile, flips red fives or removes the tiles. A tap commits on
 * release, so a small finger drift no longer loses it to a suppressed click,
 * and a drag starts only after the pointer crosses the slop into another tile.
 * The tray itself caps nothing; the result rail reports a hand that does not
 * add up. The status line under the tray keeps a single row: draft problems
 * replace the drag hint there and a disclosure anchored to the row lists every
 * problem, so appending tiles never moves the palette.
 */
function HandArea(props: HandAreaProps): JSX.Element {
  const settings = getSettingsStore();
  const t = useMessages();
  const [selection, setSelection] = createSignal<readonly number[]>([]);
  const [pressedIndex, setPressedIndex] = createSignal<number>();
  const [statusOpen, setStatusOpen] = createSignal(false);
  const statusListId = createUniqueId();
  let gesture: TrayGesture | undefined;
  let statusRow: HTMLDivElement | undefined;

  // Keyboard shortcuts mutate the tray without going through the pick
  // handlers; stale indexes would point at wrong tiles, so the pick resets
  // whenever the concealed tiles change. The memo keeps the array identity, so
  // sibling draft edits (honba, dora, melds) do not clear an active pick.
  const closedTiles = createMemo(() => props.value.closedTiles);
  createEffect((previous: readonly Tile[] | undefined) => {
    const tiles = closedTiles();
    if (previous !== undefined) {
      setSelection([]);
    }
    return tiles;
  });
  const statusProblems = (): readonly string[] => props.status?.problems ?? [];
  createEffect((previous: number | undefined) => {
    const count = statusProblems().length;
    if (previous !== undefined && previous !== count) {
      setStatusOpen(false);
    }
    return count;
  });

  const locale = (): 'ja' | 'zh' => settings.value().locale;
  const winningSet = (): boolean => isWinningTileSet(props.value);
  const statusText = (): string | undefined => {
    if (props.status !== undefined) {
      return props.status.message;
    }
    return selection().length === 0 ? t().handTrayHint : undefined;
  };
  const toggleTile = (index: number): void => {
    setSelection(toggle(selection(), index));
  };
  const abortGesture = (active: TrayGesture): void => {
    active.aborted = true;
    setPressedIndex(undefined);
    if (active.dragging) {
      setSelection(active.before);
    }
  };
  const startGesture = (event: PointerEvent): void => {
    if (event.button !== 0) {
      return;
    }
    // A release outside the window can drop the pointerup; a fresh press
    // abandons the stale gesture instead of being ignored.
    if (gesture !== undefined) {
      dropGesture();
    }
    const target = event.target;
    if (!(target instanceof Element)) {
      return;
    }
    const tile = target.closest<HTMLElement>('[data-tray-index]');
    const index = tile?.dataset.trayIndex;
    if (index === undefined) {
      return;
    }
    const container = event.currentTarget;
    if (container instanceof Element) {
      container.setPointerCapture(event.pointerId);
    }
    gesture = {
      aborted: false,
      anchor: Number(index),
      before: selection(),
      dragging: false,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
    };
    setPressedIndex(Number(index));
  };
  /**
   * Extends the pick once the pointer crosses the slop into another tile.
   * Touch pointers keep implicit capture, so per-tile pointerenter never fires
   * while dragging; the tray hit-tests the moved pointer instead.
   */
  const moveGesture = (event: PointerEvent): void => {
    const active = gesture;
    if (
      active === undefined ||
      active.aborted ||
      event.pointerId !== active.pointerId
    ) {
      return;
    }
    if (event.pointerType === 'mouse' && event.buttons === 0) {
      cancelGesture(event);
      return;
    }
    const dx = event.clientX - active.startX;
    const dy = event.clientY - active.startY;
    if (Math.hypot(dx, dy) < DRAG_SLOP_PX) {
      return;
    }
    if (Math.abs(dy) >= Math.abs(dx)) {
      // Vertical travel belongs to page scrolling.
      abortGesture(active);
      return;
    }
    const target = tileIndexAt(event);
    if (!active.dragging) {
      if (target === active.anchor) {
        return;
      }
      // Leaving the tray without reaching another tile is no longer a tap.
      active.dragging = true;
      setPressedIndex(undefined);
      if (target === undefined) {
        return;
      }
      setSelection(range(active.anchor, target));
      return;
    }
    if (target === undefined) {
      return;
    }
    setSelection(range(active.anchor, target));
  };
  const finishGesture = (event: PointerEvent): void => {
    const active = gesture;
    if (active === undefined || event.pointerId !== active.pointerId) {
      return;
    }
    gesture = undefined;
    setPressedIndex(undefined);
    if (active.aborted || active.dragging) {
      return;
    }
    // Taps commit on release, independent of the browser click slop.
    toggleTile(active.anchor);
  };
  const cancelGesture = (event: PointerEvent): void => {
    const active = gesture;
    if (active === undefined || event.pointerId !== active.pointerId) {
      return;
    }
    gesture = undefined;
    abortGesture(active);
  };
  const dropGesture = (): void => {
    const active = gesture;
    if (active === undefined) {
      return;
    }
    gesture = undefined;
    abortGesture(active);
  };
  /** Capture loss without a pointerup (e.g. a cancelled pointer) aborts. */
  const lostGesture = (event: PointerEvent): void => {
    cancelGesture(event);
  };
  const closeStatusOnOutside = (event: PointerEvent): void => {
    const target = event.target;
    if (
      !statusOpen() ||
      !(target instanceof Node) ||
      (statusRow?.contains(target) ?? false)
    ) {
      return;
    }
    setStatusOpen(false);
  };
  const closeStatusOnEscape = (event: KeyboardEvent): void => {
    if (event.key === 'Escape') {
      setStatusOpen(false);
    }
  };

  onMount(() => {
    window.addEventListener('blur', dropGesture);
    window.addEventListener('keydown', closeStatusOnEscape);
    window.addEventListener('pointercancel', cancelGesture);
    window.addEventListener('pointermove', moveGesture);
    window.addEventListener('pointerup', finishGesture);
    document.addEventListener('pointerdown', closeStatusOnOutside);
  });
  onCleanup(() => {
    window.removeEventListener('blur', dropGesture);
    window.removeEventListener('keydown', closeStatusOnEscape);
    window.removeEventListener('pointercancel', cancelGesture);
    window.removeEventListener('pointermove', moveGesture);
    window.removeEventListener('pointerup', finishGesture);
    document.removeEventListener('pointerdown', closeStatusOnOutside);
  });

  return (
    <div class="flex flex-col gap-2">
      <div
        aria-label={t().hand}
        class="calc-tray [touch-action:pan-y]"
        data-calc-tray=""
        onLostPointerCapture={lostGesture}
        onPointerDown={startGesture}
        ref={node => {
          props.onTray?.(node);
        }}
        role="group"
      >
        <For each={props.value.closedTiles}>
          {(tile, index) => (
            <SelectableTile
              index={index()}
              locale={locale()}
              onTap={toggleTile}
              pressed={pressedIndex() === index()}
              selected={selection().includes(index())}
              tile={tile}
            />
          )}
        </For>
        <Show
          when={
            props.value.closedTiles.length === 0 &&
            props.value.melds.length === 0 &&
            !winningSet()
          }
        >
          <span class="self-center text-xs text-[var(--text-muted)]">
            {t().handTrayEmpty}
          </span>
        </Show>
        <Show when={winningSet()}>
          <span
            aria-label={`${t().handWinning} ${tileName(props.value.winningTile, locale())}`}
            class="inline-flex shrink-0 items-center gap-0.5 rounded-[var(--radius-sm)] p-0.5 outline-2 outline-offset-1 outline-[var(--accent)]"
            role="group"
          >
            <TileView
              class="calc-tile--winning"
              size="sm"
              tile={props.value.winningTile}
            />
            <button
              aria-label={t().handClearWinning}
              class="h-5 w-5 rounded-[var(--radius-pill)] border-0 bg-[var(--surface-sunken)] text-xs leading-none text-[var(--text-muted)]"
              onClick={() => {
                props.onClearWinning();
              }}
              type="button"
            >
              ×
            </button>
          </span>
        </Show>
        <For each={props.value.melds}>
          {(meld, index) => (
            <MeldGroup
              index={index()}
              meld={meld}
              onChangeFrom={props.onChangeMeldFrom}
              onRemove={props.onRemoveMeld}
              value={props.value}
            />
          )}
        </For>
      </div>

      <HandSelectionBar
        onClearSelection={() => {
          setSelection([]);
        }}
        onMakeMeld={props.onMakeMeld}
        onMarkWinning={props.onMarkWinning}
        onRemoveSelection={props.onRemoveSelection}
        onToggleRed={props.onToggleRed}
        selection={selection()}
        value={props.value}
      />

      <div
        class="relative flex items-center gap-2"
        ref={node => {
          statusRow = node;
        }}
      >
        <p
          class={cx(
            'min-h-[18px] min-w-0 flex-1 truncate text-xs',
            props.status?.error === true
              ? 'text-[var(--danger)]'
              : 'text-[var(--text-muted)]',
          )}
          title={props.status?.message}
        >
          {statusText()}
        </p>
        <Show when={statusProblems().length > 0}>
          <>
            <button
              aria-controls={statusListId}
              aria-expanded={statusOpen()}
              class="shrink-0 rounded-[var(--radius-pill)] border-0 bg-[var(--surface-sunken)] px-2 py-0.5 text-xs leading-none text-[var(--text-muted)]"
              onClick={() => {
                setStatusOpen(open => !open);
              }}
              type="button"
            >
              {t().handProblemsToggle(statusProblems().length)}
            </button>
            <Show when={statusOpen()}>
              <ul
                class="absolute top-full right-0 left-0 z-20 m-0 flex max-h-64 list-none flex-col gap-1 overflow-y-auto rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--surface-raised)] p-2 text-xs shadow-[var(--shadow-md)]"
                id={statusListId}
              >
                <For each={statusProblems()}>
                  {problem => <li>{problem}</li>}
                </For>
              </ul>
            </Show>
          </>
        </Show>
      </div>
    </div>
  );
}

/** Inclusive index range in either direction. */
function range(from: number, to: number): number[] {
  const start = Math.min(from, to);
  const end = Math.max(from, to);
  return Array.from({ length: end - start + 1 }, (_, offset) => start + offset);
}

/**
 * One concealed tile; keyboard activation toggles it, pointer presses run
 * through the tray gesture.
 */
function SelectableTile(props: SelectableTileProps): JSX.Element {
  const t = useMessages();
  return (
    <button
      aria-label={tileName(props.tile, props.locale)}
      aria-pressed={props.selected}
      class={cx(
        'shrink-0 rounded-[var(--radius-sm)] border-0 bg-transparent p-0',
        props.pressed && 'scale-95 opacity-80',
        props.selected &&
          'outline-2 outline-[var(--accent)] outline-offset-2 -translate-y-0.5',
      )}
      data-tray-index={props.index}
      onClick={event => {
        if (event.detail > 0) {
          return;
        }
        props.onTap(props.index);
      }}
      type="button"
    >
      <TileView size="sm" tile={props.tile} />
      <Show when={props.selected}>
        <span class="sr-only">{t().handSelection(1)}</span>
      </Show>
    </button>
  );
}

/** Index of the tray tile under the pointer, ignoring anything else. */
function tileIndexAt(event: PointerEvent): number | undefined {
  const hit = document
    .elementFromPoint(event.clientX, event.clientY)
    ?.closest<HTMLElement>('[data-tray-index]');
  const index = hit?.dataset.trayIndex;
  return index === undefined ? undefined : Number(index);
}

function toggle(current: readonly number[], index: number): number[] {
  return current.includes(index)
    ? current.filter(entry => entry !== index)
    : [...current, index];
}

export default HandArea;
