import {
  For,
  Show,
  createEffect,
  createMemo,
  createSignal,
  onCleanup,
  onMount,
  type JSX,
} from 'solid-js';

import Button from '../../../components/ui/Button';
import { cx } from '../../../components/ui/cx';
import TileView from '../../../components/ui/Tile';
import type { Direction, HandInput, MeldKind, Tile } from '../../../core/types';
import { meldLabel, tileName } from '../../../i18n/terms';
import { useMessages } from '../../../i18n/use-messages';
import { getSettingsStore } from '../../../store/settings';
import {
  type MeldHint,
  canAddMeld,
  canToggleRedSelection,
  isWinningTileSet,
  meldFromTiles,
} from './hand';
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
  value: HandInput;
}

interface SelectableTileProps {
  disabled?: boolean;
  index: number;
  locale: 'ja' | 'zh';
  onDragEnd: () => void;
  onDragOver: (index: number) => void;
  onDragStart: (index: number) => void;
  onTap: (index: number) => void;
  selected: boolean;
  tile: Tile;
}

/**
 * All entered tiles in one tray: the concealed hand, the winning tile and the
 * melds built from it. Tiles are picked by tapping or by dragging over a range;
 * the action bar turns the pick into a meld or the winning tile, flips red
 * fives or removes the tiles. The tray itself caps nothing; the result rail
 * reports a hand that does not add up.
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
  let selectionBar: HTMLDivElement | undefined;

  /** Places the floating actions under the picked range. */
  const positionSelectionBar = (): void => {
    const picked = new Set(selection());
    const bar = selectionBar;
    const wrap = trayWrap;
    if (!bar || !wrap || props.value.closedTiles.length === 0) {
      return;
    }
    const nodes = [
      ...wrap.querySelectorAll<HTMLElement>('[data-tray-index]'),
    ].filter(node => picked.has(Number(node.dataset.trayIndex)));
    if (nodes.length === 0) {
      return;
    }
    const wrapRect = wrap.getBoundingClientRect();
    const rects = nodes.map(node => node.getBoundingClientRect());
    const left = Math.min(...rects.map(rect => rect.left));
    const right = Math.max(...rects.map(rect => rect.right));
    const tray = wrap.querySelector('.calc-tray');
    const trayBottom =
      tray === null ? wrapRect.bottom : tray.getBoundingClientRect().bottom;
    const width = bar.offsetWidth;
    const x = Math.min(
      Math.max((left + right - width) / 2 - wrapRect.left, 0),
      Math.max(0, wrap.clientWidth - width),
    );
    bar.style.left = `${String(x)}px`;
    bar.style.top = `${String(trayBottom - wrapRect.top + 6)}px`;
  };

  createEffect(positionSelectionBar);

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

  onMount(() => {
    window.addEventListener('resize', positionSelectionBar);
  });
  onCleanup(() => {
    window.removeEventListener('resize', positionSelectionBar);
  });

  const locale = (): 'ja' | 'zh' => settings.value().locale;
  const winningSet = (): boolean => isWinningTileSet(props.value);
  const hintText = (hint: MeldHint): string =>
    ({
      limit: t().handMeldHintLimit,
      'sanma-no-chi': t().handMeldHintSanmaNoChi,
    })[hint];
  const meldHints = (): string[] => {
    const hints = meldKindsFor(selection().length).flatMap(
      kind => canAddMeld(props.value, kind).hint ?? [],
    );
    return [...new Set(hints)].map(hint => hintText(hint));
  };
  const canMeld = (kind: MeldKind): boolean =>
    meldFromTiles(props.value, kind, selection()) !== undefined;
  /** Runs one action on the current pick and clears the pick afterwards. */
  const endDrag = (): void => {
    setAnchor(undefined);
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
          onPointerLeave={endDrag}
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
                onDragOver={target => {
                  const start = anchor();
                  if (start === undefined) {
                    return;
                  }
                  dragged = true;
                  setSelection(range(start, target));
                }}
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

        <Show when={selection().length > 0}>
          <div
            aria-label={t().handSelection(selection().length)}
            class="calc-selection"
            ref={node => {
              selectionBar = node;
            }}
            role="group"
          >
            <span class="text-xs font-bold text-[var(--accent)]">
              {t().handSelection(selection().length)}
            </span>
            <Show when={selection().length === 1}>
              <Button
                disabled={props.disabled}
                onClick={() => {
                  const index = selection()[0];
                  if (index !== undefined) {
                    setSelection([]);
                    props.onMarkWinning(index);
                  }
                }}
                size="sm"
                variant="ghost"
              >
                {t().handActionsMarkWinning}
              </Button>
            </Show>
            <For each={meldKindsFor(selection().length)}>
              {kind => (
                <Button
                  disabled={(props.disabled ?? false) || !canMeld(kind)}
                  onClick={() => {
                    const indexes = selection();
                    setSelection([]);
                    props.onMakeMeld(kind, indexes);
                  }}
                  size="sm"
                  variant="ghost"
                >
                  {meldLabel(kind, locale())}
                </Button>
              )}
            </For>
            <Show when={canToggleRedSelection(props.value, selection())}>
              <Button
                onClick={() => {
                  const indexes = selection();
                  setSelection([]);
                  props.onToggleRed(indexes);
                }}
                size="sm"
                variant="ghost"
              >
                {t().handActionsRed}
              </Button>
            </Show>
            <Button
              disabled={props.disabled}
              onClick={() => {
                const indexes = selection();
                setSelection([]);
                props.onRemoveSelection(indexes);
              }}
              size="sm"
              variant="danger"
            >
              {t().handActionsRemove}
            </Button>
            <Button
              onClick={() => {
                setSelection([]);
              }}
              size="sm"
              variant="ghost"
            >
              {t().cancel}
            </Button>
            <Show when={meldHints().length > 0}>
              <span class="text-[11px] text-[var(--text-muted)]">
                {meldHints().join('；')}
              </span>
            </Show>
          </div>
        </Show>
      </div>

      <p class="min-h-[18px] text-xs text-[var(--text-muted)]">
        {selection().length === 0 ? t().handTrayHint : undefined}
      </p>
    </div>
  );
}

/** Melds a selection of this size can become. */
function meldKindsFor(count: number): readonly MeldKind[] {
  if (count === 3) {
    return ['chi', 'pon'];
  }
  return count === 4 ? ['daiminkan', 'shouminkan', 'ankan'] : [];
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
      onPointerEnter={() => {
        props.onDragOver(props.index);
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

function toggle(current: readonly number[], index: number): number[] {
  return current.includes(index)
    ? current.filter(entry => entry !== index)
    : [...current, index];
}

export default HandArea;
