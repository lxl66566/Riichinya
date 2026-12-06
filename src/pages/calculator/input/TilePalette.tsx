import { For, Show, type JSX } from 'solid-js';

import TileView from '../../../components/ui/Tile';
import type { RuleKind, Tile as TileValue } from '../../../core/types';
import { suitName, tileName } from '../../../i18n/terms';
import { useMessages } from '../../../i18n/use-messages';
import { getSettingsStore } from '../../../store/settings';
import {
  ALL_TILES,
  HONOR_TILES,
  SUIT_ROWS,
  SUIT_TILES,
  isTileLegal,
  type Suit,
} from './tiles';

export interface TilePaletteProps {
  /** Renders only the tile rows, e.g. inside a picker dialog. */
  bare?: boolean;
  buffer?: string;
  disabled?: boolean;
  /** Adds one tile; `origin` is its palette face, e.g. for a fly-in. */
  onPick: (tile: TileValue, origin: HTMLElement) => void;
  /** Restricts the tiles that can be picked, e.g. dora indicators. */
  pickable?: (tile: TileValue) => boolean;
  rule: RuleKind;
}

interface PaletteHit {
  element: HTMLElement;
  tile: TileValue;
}

interface PaletteTileProps {
  blocked: boolean;
  label: string;
  tile: TileValue;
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
  const tile = ALL_TILES.find(entry => entry === element.dataset.paletteValue);
  return tile === undefined ? undefined : { element, tile };
}

function PaletteTile(props: PaletteTileProps): JSX.Element {
  return (
    <button
      aria-disabled={props.blocked}
      aria-label={props.label}
      class="shrink-0 rounded-[var(--radius-sm)] border-0 bg-transparent p-0"
      data-palette-tile=""
      data-palette-value={props.tile}
      disabled={props.blocked}
      type="button"
    >
      <TileView size="sm" tile={props.tile} />
    </button>
  );
}

/**
 * Always-visible palette: three numbered suits plus honors. A press adds its
 * face, and dragging adds every face the pointer crosses, so a run costs one
 * gesture. Faces picked by the current swipe are remembered, as their copies
 * shrink with every add and re-entering one must not add it twice.
 */
function TilePalette(props: TilePaletteProps): JSX.Element {
  const settings = getSettingsStore();
  const t = useMessages();
  let swipe: Set<TileValue> | undefined;

  const locale = (): 'ja' | 'zh' => settings.value().locale;
  const allows = (tile: TileValue): boolean =>
    !props.disabled &&
    isTileLegal(tile, props.rule) &&
    (props.pickable?.(tile) ?? true);
  const pick = (hit: PaletteHit): void => {
    if (allows(hit.tile)) {
      props.onPick(hit.tile, hit.element);
    }
  };
  /**
   * Pointer picks add on `pointerdown`; their follow-up click carries a click
   * count. Keyboard and assistive activation only fires that click.
   */
  const activate = (event: MouseEvent): void => {
    if (event.detail > 0) {
      return;
    }
    const hit = paletteHit(event.target);
    if (hit !== undefined) {
      pick(hit);
    }
  };
  const startSwipe = (event: PointerEvent): void => {
    if (event.button !== 0) {
      return;
    }
    const hit = paletteHit(event.target);
    if (hit === undefined) {
      return;
    }
    swipe = new Set([hit.tile]);
    pick(hit);
  };
  /** Touch pointers keep implicit capture, so the palette hit-tests instead. */
  const extendSwipe = (event: PointerEvent): void => {
    const active = swipe;
    if (active === undefined) {
      return;
    }
    const hit = paletteHit(
      document.elementFromPoint(event.clientX, event.clientY),
    );
    if (hit === undefined || active.has(hit.tile)) {
      return;
    }
    active.add(hit.tile);
    pick(hit);
  };
  const endSwipe = (): void => {
    swipe = undefined;
  };
  /** Tiles the current rule never uses are hidden rather than disabled. */
  const suitTiles = (suit: Suit): readonly TileValue[] =>
    SUIT_TILES[suit].filter(tile => isTileLegal(tile, props.rule));

  const rows = (): JSX.Element => (
    <div
      // Vertical pans still scroll the page; only sideways drags pick faces.
      class="flex [touch-action:pan-y] flex-col gap-1"
      onClick={activate}
      onPointerCancel={endSwipe}
      onPointerDown={startSwipe}
      onPointerLeave={endSwipe}
      onPointerMove={extendSwipe}
      onPointerUp={endSwipe}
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
                  blocked={!allows(tile)}
                  label={tileName(tile, locale())}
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
              blocked={!allows(tile)}
              label={tileName(tile, locale())}
              tile={tile}
            />
          )}
        </For>
      </div>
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
