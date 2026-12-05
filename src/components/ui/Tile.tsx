import { Show, type JSX } from 'solid-js';

import type { Tile } from '../../core/types';
import { tileName } from '../../i18n/terms';
import { getSettingsStore } from '../../store/settings';
import { cx } from './cx';
import { TILE_IMAGES } from './tile-images';

export interface TileProps {
  class?: string;
  disabled?: boolean;
  /** Renders a tile button; omit it to render a static tile. */
  onClick?: (tile: Tile) => void;
  selected?: boolean;
  size?: TileSize;
  tile: Tile;
}

export type TileSize = 'lg' | 'md' | 'sm';

/**
 * Mahjong tile drawn with the vendored tile faces. Red fives carry their own
 * artwork; every size keeps a 44px touch target in the smallest variant. The
 * component is not named `Tile`, so the default export does not collide with the
 * `Tile` value type it renders.
 */
function TileView(props: TileProps): JSX.Element {
  const settings = getSettingsStore();
  const reading = (): string => tileName(props.tile, settings.value().locale);
  const className = () =>
    cx(
      'tile',
      `tile--${props.size ?? 'md'}`,
      props.selected ? 'tile--selected' : undefined,
      props.class,
    );
  const face = () => (
    <img
      alt=""
      aria-hidden="true"
      class="tile-face"
      draggable="false"
      src={TILE_IMAGES[props.tile]}
    />
  );

  return (
    <Show
      fallback={
        <span aria-label={reading()} class={className()} role="img">
          {face()}
        </span>
      }
      when={props.onClick}
    >
      {onClick => (
        <button
          aria-label={reading()}
          aria-pressed={props.selected}
          class={className()}
          disabled={props.disabled}
          onClick={() => {
            onClick()(props.tile);
          }}
          type="button"
        >
          {face()}
        </button>
      )}
    </Show>
  );
}

export default TileView;
