import { For, Show, type JSX } from 'solid-js';

import { cx } from '../../../components/ui/cx';
import TileView from '../../../components/ui/Tile';
import type { RuleKind, Tile as TileValue } from '../../../core/types';
import { suitName, tileName } from '../../../i18n/terms';
import { useMessages } from '../../../i18n/use-messages';
import { getSettingsStore } from '../../../store/settings';
import {
  HONOR_TILES,
  PLAIN_FIVE,
  RED_FIVE,
  SUIT_ROWS,
  SUIT_TILES,
  type Suit,
  isTileLegal,
} from './hand';

export interface TilePaletteProps {
  buffer?: string;
  disabled?: boolean;
  onCancel?: () => void;
  onPick: (tile: TileValue) => void;
  onToggleRedFive?: (suit: Suit) => void;
  /** Restricts the tiles that can be picked, e.g. dora indicators. */
  pickable?: (tile: TileValue) => boolean;
  pickLabel?: string;
  redFive: Record<Suit, boolean>;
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

/** Always-visible palette: three numbered suits plus honors, and 赤5 switches. */
function TilePalette(props: TilePaletteProps): JSX.Element {
  const settings = getSettingsStore();
  const t = useMessages();
  const locale = (): 'ja' | 'zh' => settings.value().locale;
  const allows = (tile: TileValue): boolean =>
    !props.disabled &&
    isTileLegal(tile, props.rule) &&
    (props.pickable?.(tile) ?? true);
  const paletteFive = (suit: Suit): TileValue =>
    props.redFive[suit] ? RED_FIVE[suit] : (SUIT_TILES[suit][4] ?? '5m');
  const pick = (tile: TileValue): void => {
    if (allows(tile)) {
      props.onPick(tile);
    }
  };

  return (
    <section
      aria-label={t().palette}
      class="flex flex-col gap-2 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface-raised)] p-2"
    >
      <div class="flex min-h-6 items-center gap-2">
        <span class="text-xs font-semibold text-[var(--text-muted)]">
          {props.pickLabel ?? t().palette}
        </span>
        <Show when={props.buffer}>
          <span class="rounded-[var(--radius-sm)] bg-[var(--surface-sunken)] px-1.5 font-mono text-xs text-[var(--accent)]">
            {props.buffer}
          </span>
        </Show>
        <Show when={props.pickLabel}>
          <button
            class="calc-target ml-auto min-h-6 rounded-[var(--radius-pill)] px-2 text-xs text-[var(--text-muted)]"
            onClick={() => {
              props.onCancel?.();
            }}
            type="button"
          >
            {t().palettePickCancel}
          </button>
        </Show>
      </div>

      <For each={SUIT_ROWS}>
        {suit => (
          <div class="flex items-center gap-0.5">
            <span class="w-3 shrink-0 text-center text-xs text-[var(--text-muted)]">
              {suitName(suit, locale())}
            </span>
            <For each={SUIT_TILES[suit]}>
              {tile => {
                const shown = (): TileValue =>
                  tile === PLAIN_FIVE[suit] ? paletteFive(suit) : tile;
                return (
                  <PaletteTile
                    blocked={!allows(shown())}
                    label={tileName(shown(), locale())}
                    onClick={() => {
                      pick(shown());
                    }}
                    tile={shown()}
                  />
                );
              }}
            </For>
          </div>
        )}
      </For>

      <div class="flex items-center gap-0.5">
        <span class="w-3 shrink-0 text-center text-xs text-[var(--text-muted)]">
          {locale() === 'ja' ? '字' : '字'}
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

      <div class="flex gap-1">
        <For each={SUIT_ROWS}>
          {suit => (
            <button
              aria-disabled={
                props.disabled === true ||
                (props.rule === 'sanma' && suit === 'm')
              }
              aria-label={t().paletteRedFive(suitName(suit, locale()))}
              aria-pressed={props.redFive[suit]}
              class={cx(
                'min-h-11 flex-1 rounded-[var(--radius-md)] border text-xs font-semibold',
                props.redFive[suit]
                  ? 'border-[var(--danger)] bg-[var(--danger-soft)] text-[var(--danger)]'
                  : 'border-[var(--border)] bg-[var(--surface-raised)] text-[var(--text-muted)]',
              )}
              disabled={
                props.disabled === true ||
                props.onToggleRedFive === undefined ||
                (props.rule === 'sanma' && suit === 'm')
              }
              onClick={() => {
                props.onToggleRedFive?.(suit);
              }}
              type="button"
            >
              {t().paletteRedFive(suitName(suit, locale()))}
            </button>
          )}
        </For>
      </div>
    </section>
  );
}

export default TilePalette;
