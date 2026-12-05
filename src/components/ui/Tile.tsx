import { Show, type JSX } from 'solid-js';

import type { Tile } from '../../core/types';
import { cx } from './cx';

export interface TileFace {
  /** Rank glyph, 一..九; empty for honor tiles. */
  rank: string;
  /** Chinese reading, also the accessible label. */
  reading: string;
  /** Suit glyph, or the honor glyph. */
  suit: string;
}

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

const RANK_GLYPHS: Record<string, string> = {
  '0': '五',
  '1': '一',
  '2': '二',
  '3': '三',
  '4': '四',
  '5': '五',
  '6': '六',
  '7': '七',
  '8': '八',
  '9': '九',
};

const SUIT_GLYPHS: Record<string, string> = { m: '萬', p: '筒', s: '索' };
const SUIT_READINGS: Record<string, string> = { m: '万', p: '筒', s: '索' };

const HONORS: Record<string, TileFace> = {
  '1z': { rank: '', reading: '东风', suit: '東' },
  '2z': { rank: '', reading: '南风', suit: '南' },
  '3z': { rank: '', reading: '西风', suit: '西' },
  '4z': { rank: '', reading: '北风', suit: '北' },
  '5z': { rank: '', reading: '白板', suit: '白' },
  '6z': { rank: '', reading: '发财', suit: '發' },
  '7z': { rank: '', reading: '红中', suit: '中' },
};

/** Splits a `riichi-score` tile string into face glyphs and a Chinese reading. */
export function tileFace(tile: Tile): TileFace {
  const honor = HONORS[tile];
  if (honor) {
    return honor;
  }
  const suit = tile.slice(-1);
  const rank = tile.slice(0, -1);
  const rankGlyph = RANK_GLYPHS[rank] ?? rank;
  const suitReading = SUIT_READINGS[suit] ?? '';
  return {
    rank: rankGlyph,
    reading: `${rank === '0' ? '赤' : ''}${rankGlyph}${suitReading}`,
    suit: SUIT_GLYPHS[suit] ?? '',
  };
}

/**
 * Mahjong tile drawn with text only. Red fives ('0m'/'0p'/'0s') paint
 * themselves red; sizes keep a 44px touch target in the smallest variant.
 */
function Tile(props: TileProps): JSX.Element {
  const face = () => tileFace(props.tile);
  const className = () =>
    cx(
      'tile',
      `tile--${props.size ?? 'md'}`,
      face().rank === '' ? 'tile--honor' : undefined,
      props.tile.startsWith('0') ? 'tile--red' : undefined,
      props.selected ? 'tile--selected' : undefined,
      props.class,
    );
  const faceContent = () => (
    <>
      <span class="tile-rank">{face().rank}</span>
      <span class="tile-suit">{face().suit}</span>
    </>
  );

  return (
    <Show
      fallback={
        <span aria-label={face().reading} class={className()} role="img">
          {faceContent()}
        </span>
      }
      when={props.onClick}
    >
      {onClick => (
        <button
          aria-label={face().reading}
          aria-pressed={props.selected}
          class={className()}
          disabled={props.disabled}
          onClick={() => {
            onClick()(props.tile);
          }}
          type="button"
        >
          {faceContent()}
        </button>
      )}
    </Show>
  );
}

export default Tile;
