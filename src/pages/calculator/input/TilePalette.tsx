import { For, Show, type JSX } from 'solid-js';

import TileView from '../../../components/ui/Tile';
import type { RuleKind, Tile as TileValue } from '../../../core/types';
import { suitName, tileName } from '../../../i18n/terms';
import { useMessages } from '../../../i18n/use-messages';
import { getSettingsStore } from '../../../store/settings';
import {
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
  onPick: (tile: TileValue) => void;
  /** Restricts the tiles that can be picked, e.g. dora indicators. */
  pickable?: (tile: TileValue) => boolean;
  rule: RuleKind;
}

interface PaletteTileProps {
  blocked: boolean;
  label: string;
  onClick: () => void;
  tile: TileValue;
}

function PaletteTile(props: PaletteTileProps): JSX.Element {
  return (
    <button
      aria-disabled={props.blocked}
      aria-label={props.label}
      class="shrink-0 rounded-[var(--radius-sm)] border-0 bg-transparent p-0"
      data-palette-tile=""
      disabled={props.blocked}
      onClick={() => {
        props.onClick();
      }}
      type="button"
    >
      <TileView size="sm" tile={props.tile} />
    </button>
  );
}

/** Always-visible palette: three numbered suits plus honors. */
function TilePalette(props: TilePaletteProps): JSX.Element {
  const settings = getSettingsStore();
  const t = useMessages();
  const locale = (): 'ja' | 'zh' => settings.value().locale;
  const allows = (tile: TileValue): boolean =>
    !props.disabled &&
    isTileLegal(tile, props.rule) &&
    (props.pickable?.(tile) ?? true);
  const pick = (tile: TileValue): void => {
    if (allows(tile)) {
      props.onPick(tile);
    }
  };
  /** Tiles the current rule never uses are hidden rather than disabled. */
  const suitTiles = (suit: Suit): readonly TileValue[] =>
    SUIT_TILES[suit].filter(tile => isTileLegal(tile, props.rule));

  const rows = (): JSX.Element => (
    <>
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
                  onClick={() => {
                    pick(tile);
                  }}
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
              onClick={() => {
                pick(tile);
              }}
              tile={tile}
            />
          )}
        </For>
      </div>
    </>
  );

  return (
    <Show
      fallback={<div class="flex flex-col gap-1">{rows()}</div>}
      when={!props.bare}
    >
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
