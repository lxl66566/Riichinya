import { For, Show, type JSX } from 'solid-js';

import TileView from '../../../components/ui/Tile';
import type { Direction, HandInput, MeldInput } from '../../../core/types';
import { meldLabel, seatLabel, seatRelationLabel } from '../../../i18n/terms';
import { useMessages } from '../../../i18n/use-messages';
import { getSettingsStore } from '../../../store/settings';
import { isCalledMeld, seatRelation, seatsFor } from './hand';

export interface MeldGroupProps {
  disabled?: boolean;
  index: number;
  meld: MeldInput;
  onChangeFrom: (index: number, from: Direction) => void;
  onRemove: (index: number) => void;
  value: HandInput;
}

/** One meld inside the tile tray: kind, tiles, caller and a remove button. */
export function MeldGroup(props: MeldGroupProps): JSX.Element {
  const settings = getSettingsStore();
  const t = useMessages();
  const locale = (): 'ja' | 'zh' => settings.value().locale;
  const label = (): string => meldLabel(props.meld.kind, locale());

  return (
    <div
      aria-label={`${label()} ${props.meld.tiles.join(' ')}`}
      class="calc-meld"
      role="group"
    >
      <span class="calc-meld-kind">{label()}</span>
      <For each={props.meld.tiles}>
        {tile => <TileView size="sm" tile={tile} />}
      </For>
      <Show when={isCalledMeld(props.meld.kind)}>
        <Show
          fallback={
            <span class="calc-meld-from-text">{t().meldChiFromKamicha}</span>
          }
          when={props.meld.kind !== 'chi'}
        >
          <select
            aria-label={t().meldCalledFrom}
            class="calc-meld-from"
            disabled={props.disabled ?? false}
            onChange={event => {
              const from = seatsFor(props.value.rule).find(
                seat => seat === event.currentTarget.value,
              );
              if (from !== undefined) {
                props.onChangeFrom(props.index, from);
              }
            }}
            value={props.meld.from}
          >
            <For each={seatsFor(props.value.rule)}>
              {seat => (
                <option value={seat}>
                  {seatRelationLabel(
                    seatRelation(props.value.seatWind, seat, props.value.rule),
                    locale(),
                  )}{' '}
                  {seatLabel(seat, locale())}
                </option>
              )}
            </For>
          </select>
        </Show>
      </Show>
      <button
        aria-label={`${label()} ${t().remove}`}
        class="calc-meld-remove"
        disabled={props.disabled ?? false}
        onClick={() => {
          props.onRemove(props.index);
        }}
        type="button"
      >
        ×
      </button>
    </div>
  );
}
