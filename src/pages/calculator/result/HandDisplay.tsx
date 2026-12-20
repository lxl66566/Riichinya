/** Hand shape of one interpretation: groups, pair, or the 七対子/国士 tile list. */
import type { GroupType, StandardGroup } from 'riichi-score';
import { For, Show, createMemo, type JSX } from 'solid-js';

import TileView from '../../../components/ui/Tile';
import { formatTiles, normalizeTile } from '../../../core/tiles';
import type { HandInput, ScoreInterpretation, Tile } from '../../../core/types';
import type { Locale } from '../../../i18n/locale';
import { waitLabel } from '../../../i18n/terms';
import { useMessages } from '../../../i18n/use-messages';
import { getSettingsStore } from '../../../store/settings';
import { withDisplayRedFives } from './display-red-fives';

const GROUP_LABELS: Record<GroupType, Record<Locale, string>> = {
  ankan: { ja: '暗槓', zh: '暗杠' },
  daiminkan: { ja: '明槓', zh: '大明杠' },
  run: { ja: '順子', zh: '顺子' },
  shouminkan: { ja: '加槓', zh: '加杠' },
  triplet: { ja: '刻子', zh: '刻子' },
};

export interface HandDisplayProps {
  hand: HandInput;
  interpretation: ScoreInterpretation;
}

function HandDisplay(props: HandDisplayProps): JSX.Element {
  const settings = getSettingsStore();
  const t = useMessages();
  const locale = (): Locale => settings.value().locale;
  const shape = createMemo(() =>
    withDisplayRedFives(props.hand, props.interpretation),
  );
  const winningIndex = (tiles: readonly Tile[]): number => {
    const winning = normalizeTile(props.hand.winningTile);
    // The wait tile comes from the scoring input, not from the group order.
    return tiles.findIndex(tile => normalizeTile(tile) === winning);
  };

  return (
    <section aria-label={t().handShapeTitle} class="calc-section">
      <div class="calc-section-head">
        <h3 class="calc-section-title">{t().handShapeTitle}</h3>
        <span class="calc-section-hint">
          {t().waitLabel}: {waitLabel(shape().waitType, locale())}
        </span>
      </div>
      <div class="flex flex-wrap items-end gap-x-2.5 gap-y-1.5">
        <For each={shape().groups}>
          {group => (
            <div
              aria-label={`${GROUP_LABELS[group.type][locale()]} ${formatTiles([...group.tiles])}`}
              class="flex flex-wrap gap-0.5"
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
        <Show when={shape().pair}>
          {pair => (
            <div
              aria-label={`${t().handPair} ${formatTiles([...pair().tiles])}`}
              class="flex flex-wrap gap-0.5"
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
        <Show when={shape().tiles}>
          {tiles => (
            <div
              aria-label={`${t().hand} ${formatTiles([...tiles()])}`}
              class="flex flex-wrap gap-0.5"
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
