/** Hand shape of one interpretation: groups, pair, or the 七対子/国士 tile list. */
import type { GroupType, StandardGroup } from 'riichi-score';
import { For, Show, type JSX } from 'solid-js';

import { formatTiles, normalizeTile } from '../../../core/tiles';
import type { ScoreInterpretation, Tile } from '../../../core/types';
import { TileView } from '../input/TileView';
import { WAIT_LABELS } from './labels';

const GROUP_LABELS: Record<GroupType, string> = {
  ankan: '暗槓',
  daiminkan: '明槓',
  run: '顺子',
  shouminkan: '加槓',
  triplet: '刻子',
};

export interface HandDisplayProps {
  interpretation: ScoreInterpretation;
  winningTile: Tile;
}

function HandDisplay(props: HandDisplayProps): JSX.Element {
  const winningIndex = (tiles: readonly Tile[]): number => {
    const winning = normalizeTile(props.winningTile);
    // The wait tile comes from the scoring input, not from the group order.
    return tiles.findIndex(tile => normalizeTile(tile) === winning);
  };

  return (
    <section aria-label="手牌牌型" class="calc-section">
      <div class="calc-section-head">
        <h3 class="calc-section-title">牌型</h3>
        <span class="calc-section-hint">
          待ち {WAIT_LABELS[props.interpretation.waitType]}
        </span>
      </div>
      <div class="calc-hand">
        <For each={props.interpretation.groups}>
          {group => (
            <div
              aria-label={`${GROUP_LABELS[group.type]} ${formatTiles([...group.tiles])}`}
              class="calc-hand-group"
              role="group"
            >
              <For each={group.tiles}>
                {(tile, index) => (
                  <TileView
                    class={tileClass(
                      group,
                      index(),
                      group.isFinalWait,
                      winningIndex(group.tiles),
                    )}
                    size="sm"
                    tile={tile}
                  />
                )}
              </For>
            </div>
          )}
        </For>
        <Show when={props.interpretation.pair}>
          {pair => (
            <div
              aria-label={`雀头 ${formatTiles([...pair().tiles])}`}
              class="calc-hand-group"
              role="group"
            >
              <For each={pair().tiles}>
                {(tile, index) => (
                  <TileView
                    class={
                      pair().isFinalWait &&
                      index() === winningIndex(pair().tiles)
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
        </Show>
        <Show when={props.interpretation.tiles}>
          {tiles => (
            <div
              aria-label={`手牌 ${formatTiles([...tiles()])}`}
              class="calc-hand-group"
              role="group"
            >
              <For each={tiles()}>
                {(tile, index) => (
                  <TileView
                    class={
                      index() === winningIndex(tiles())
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
        </Show>
      </div>
      <Show
        when={
          props.interpretation.isStandardHand &&
          props.interpretation.dora.aka > 0
        }
      >
        <p class="calc-hand-note">
          面子与雀头中的赤五按普通五显示，赤宝牌计入上方宝牌。
        </p>
      </Show>
    </section>
  );
}

function tileClass(
  group: StandardGroup,
  index: number,
  isFinalWait: boolean,
  winning: number,
): string | undefined {
  const parts: string[] = [];
  if (group.calledIndex === index) {
    parts.push('calc-tile--sideways');
  }
  if (isFinalWait && index === winning) {
    parts.push('calc-tile--winning');
  }
  return parts.length === 0 ? undefined : parts.join(' ');
}

export default HandDisplay;
