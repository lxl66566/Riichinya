import { For, Show, type JSX } from 'solid-js';

import TileView from '../../../components/ui/Tile';
import type { Direction, HandInput, MeldInput } from '../../../core/types';
import { meldLabel, seatLabel, seatRelationLabel } from '../../../i18n/terms';
import { useMessages } from '../../../i18n/use-messages';
import { getSettingsStore } from '../../../store/settings';
import { isCalledMeld } from './melds';
import { seatRelation, seatsFor } from './seats';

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
  const callerSeats = (): readonly Direction[] =>
    seatsFor(props.value.rule).filter(seat => seat !== props.value.seatWind);

  return (
    <div
      aria-label={`${label()} ${props.meld.tiles.join(' ')}`}
      class="inline-flex flex-wrap items-center gap-0.5 rounded-[var(--radius-sm)] border border-[var(--border-strong)] bg-[var(--surface-raised)] px-1 py-0.5"
      role="group"
    >
      <span class="px-0.5 text-[11px] font-bold text-[var(--text-muted)]">
        {label()}
      </span>
      <For each={props.meld.tiles}>
        {tile => <TileView size="sm" tile={tile} />}
      </For>
      <Show when={isCalledMeld(props.meld.kind)}>
        <Show
          fallback={
            <span class="text-[11px] text-[var(--text-muted)]">
              {t().meldChiFromKamicha}
            </span>
          }
          when={props.meld.kind !== 'chi'}
        >
          <select
            aria-label={t().meldCalledFrom}
            class="ui-field max-w-24 text-[11px]"
            disabled={props.disabled ?? false}
            onChange={event => {
              const from = callerSeats().find(
                seat => seat === event.currentTarget.value,
              );
              if (from !== undefined) {
                props.onChangeFrom(props.index, from);
              }
            }}
            value={props.meld.from}
          >
            <For each={callerSeats()}>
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
        class="h-5 w-5 rounded-[var(--radius-pill)] border-0 bg-[var(--surface-sunken)] text-xs leading-none text-[var(--text-muted)]"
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
