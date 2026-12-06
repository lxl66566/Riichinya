import {
  For,
  Show,
  createEffect,
  createMemo,
  createSignal,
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
  disabled?: boolean;
  onChangeMeldFrom: (index: number, from: Direction) => void;
  onClearWinning: () => void;
  onMakeMeld: (kind: MeldKind, indexes: readonly number[]) => void;
  onMarkWinning: (index: number) => void;
  onRemoveMeld: (index: number) => void;
  onRemoveSelection: (indexes: readonly number[]) => void;
  onToggleRed: (indexes: readonly number[]) => void;
  status?: HandStatus;
  value: HandInput;
}

/** Draft problems, joined; the result rail lists each one in full. */
export interface HandStatus {
  error: boolean;
  message: string;
}

interface SelectableTileProps {
  disabled?: boolean;
  index: number;
  locale: 'ja' | 'zh';
  onDragEnd: () => void;
  onDragStart: (index: number) => void;
  onTap: (index: number) => void;
  selected: boolean;
  tile: Tile;
}

/**
 * All entered tiles in one tray: the concealed hand, the winning tile and the
 * melds built from it. Tiles are picked by tapping or by dragging over a range;
 * the floating action bar turns the pick into a meld or the winning tile, flips
 * red fives or removes the tiles. The tray itself caps nothing; the result rail
 * reports a hand that does not add up. The status line under the tray keeps a
 * single row: draft problems replace the drag hint there, so appending tiles
 * never moves the palette.
 */
function HandArea(props: HandAreaProps): JSX.Element {
  const settings = getSettingsStore();
  const t = useMessages();
  const [selection, setSelection] = createSignal<readonly number[]>([]);
  const [anchor, setAnchor] = createSignal<number>();
  // Set once a press has grown into a range pick, so the trailing click is
  // swallowed instead of collapsing the range to one tile.
  let dragged = false;
  let trayWrap: HTMLDivElement | undefined;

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

  const locale = (): 'ja' | 'zh' => settings.value().locale;
  const winningSet = (): boolean => isWinningTileSet(props.value);
  const statusText = (): string | undefined => {
    if (props.status !== undefined) {
      return props.status.message;
    }
    return selection().length === 0 ? t().handTrayHint : undefined;
  };
  /** Ends the range press. */
  const endDrag = (): void => {
    setAnchor(undefined);
  };
  /**
   * Extends the pick from the pressed tile. Touch pointers keep implicit
   * capture, so per-tile pointerenter never fires while dragging; the tray
   * hit-tests the moved pointer instead.
   */
  const extendDrag = (event: PointerEvent): void => {
    const start = anchor();
    if (start === undefined) {
      return;
    }
    const target = tileIndexAt(event);
    if (target === undefined) {
      return;
    }
    dragged = target !== start;
    setSelection(range(start, target));
  };

  return (
    <div class="flex flex-col gap-2">
      <div
        class="relative"
        ref={node => {
          trayWrap = node;
        }}
      >
        <div
          aria-label={t().hand}
          class="calc-tray"
          onPointerCancel={endDrag}
          onPointerLeave={endDrag}
          onPointerMove={extendDrag}
          onPointerUp={endDrag}
          role="group"
        >
          <For each={props.value.closedTiles}>
            {(tile, index) => (
              <SelectableTile
                disabled={props.disabled}
                index={index()}
                locale={locale()}
                onDragEnd={endDrag}
                onDragStart={() => {
                  dragged = false;
                  setAnchor(index());
                }}
                onTap={() => {
                  setAnchor(undefined);
                  if (dragged) {
                    dragged = false;
                    return;
                  }
                  setSelection(toggle(selection(), index()));
                }}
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
                disabled={props.disabled}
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
                disabled={props.disabled}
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
          anchor={() => trayWrap}
          disabled={props.disabled}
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
      </div>

      <p
        class={cx(
          'min-h-[18px] truncate text-xs',
          props.status?.error === true
            ? 'text-[var(--danger)]'
            : 'text-[var(--text-muted)]',
        )}
        title={props.status?.message}
      >
        {statusText()}
      </p>
    </div>
  );
}

/** Inclusive index range in either direction. */
function range(from: number, to: number): number[] {
  const start = Math.min(from, to);
  const end = Math.max(from, to);
  return Array.from({ length: end - start + 1 }, (_, offset) => start + offset);
}

/** One concealed tile; a press starts a range pick, a tap toggles one index. */
function SelectableTile(props: SelectableTileProps): JSX.Element {
  const t = useMessages();
  return (
    <button
      aria-label={tileName(props.tile, props.locale)}
      aria-pressed={props.selected}
      class={cx(
        'shrink-0 rounded-[var(--radius-sm)] border-0 bg-transparent p-0',
        props.selected &&
          'outline-2 outline-[var(--accent)] outline-offset-2 -translate-y-0.5',
      )}
      data-tray-index={props.index}
      disabled={props.disabled}
      onClick={() => {
        props.onTap(props.index);
      }}
      onPointerDown={() => {
        props.onDragStart(props.index);
      }}
      onPointerUp={() => {
        props.onDragEnd();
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
