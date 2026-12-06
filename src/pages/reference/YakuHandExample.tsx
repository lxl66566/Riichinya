/** Tile illustration of a 役一覧 row: one flex group per set, pair last. */
import { For, type JSX } from 'solid-js';

import { cx } from '../../components/ui/cx';
import TileView from '../../components/ui/Tile';
import { parseTiles } from '../../core/tiles';
import type { Tile } from '../../core/types';
import type { YakuExample } from '../../core/yaku-catalog';
import { useMessages } from '../../i18n/use-messages';

export interface YakuHandExampleProps {
  class?: string;
  example: YakuExample;
}

function YakuHandExample(props: YakuHandExampleProps): JSX.Element {
  const t = useMessages();
  const groups = (): { offset: number; tiles: Tile[] }[] => {
    let offset = 0;
    return props.example.groups.map(group => {
      const tiles = parseTiles(group);
      const entry = { offset, tiles };
      offset += tiles.length;
      return entry;
    });
  };
  // The pair can repeat the winning tile; only the first copy is the wait.
  const flatTiles = (): Tile[] => groups().flatMap(group => group.tiles);
  const winningIndex = (): number => {
    const winning = props.example.winning;
    return winning === undefined ? -1 : flatTiles().indexOf(winning);
  };

  return (
    <div
      aria-label={t().refYakuExample}
      class={cx(
        'ref-yaku-hand',
        flatTiles().length > 14 && 'ref-yaku-hand--wide',
        props.class,
      )}
      role="img"
    >
      <For each={groups()}>
        {group => (
          <div class="flex gap-px">
            <For each={group.tiles}>
              {(tile, index) => (
                <TileView
                  class={
                    group.offset + index() === winningIndex()
                      ? 'calc-tile--winning'
                      : undefined
                  }
                  size="sm"
                  tile={tile}
                />
              )}
            </For>
          </div>
        )}
      </For>
    </div>
  );
}

export default YakuHandExample;
