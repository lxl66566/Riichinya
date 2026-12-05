import { For, Show, type JSX } from 'solid-js';

import Button from '../../../components/ui/Button';
import type { Direction, HandInput, MeldKind } from '../../../core/types';
import {
  MELD_KINDS,
  MELD_LABELS,
  SEAT_LABELS,
  canAddMeld,
  isCalledMeld,
  type MeldOptionState,
  meldTileCount,
  seatRelationLabel,
  seatsFor,
} from './hand';
import { TileView } from './TileView';

export interface MeldActionsProps {
  disabled?: boolean;
  onAdd: (kind: MeldKind) => void;
  value: HandInput;
}

export interface MeldListProps {
  disabled?: boolean;
  onChangeFrom: (index: number, from: Direction) => void;
  onRemove: (index: number) => void;
  onRepick: (index: number) => void;
  repicking: number;
  value: HandInput;
}

/** Meld buttons; the reason a kind is unavailable is rendered next to them. */
export function MeldActions(props: MeldActionsProps): JSX.Element {
  const option = (kind: MeldKind): MeldOptionState =>
    canAddMeld(props.value, kind);
  const hints = (): string[] => [
    ...new Set(
      MELD_KINDS.map(kind => option(kind).hint).filter(
        (hint): hint is string => hint !== undefined,
      ),
    ),
  ];
  return (
    <div class="flex flex-wrap gap-1">
      <For each={MELD_KINDS}>
        {kind => (
          <Button
            disabled={(props.disabled ?? false) || option(kind).disabled}
            onClick={() => {
              props.onAdd(kind);
            }}
            size="sm"
            variant="ghost"
          >
            {MELD_LABELS[kind]}
          </Button>
        )}
      </For>
      <Show when={hints().length > 0}>
        <span class="self-center text-xs text-[var(--text-muted)]">
          {hints().join('；')}
        </span>
      </Show>
    </div>
  );
}

/** Called melds with their caller select, kan tiles and edit actions. */
export function MeldList(props: MeldListProps): JSX.Element {
  return (
    <Show when={props.value.melds.length > 0}>
      <ul class="m-0 flex list-none flex-col gap-1 p-0">
        <For each={props.value.melds}>
          {(meld, index) => (
            <li class="flex flex-col gap-1 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface-sunken)] p-2">
              <div class="flex flex-wrap items-center gap-1">
                <span class="text-xs font-semibold">
                  {MELD_LABELS[meld.kind]}
                </span>
                <span class="text-xs text-[var(--text-muted)]">
                  {meldTileCount(meld.kind)} 张
                </span>
                <Show when={props.repicking === index()}>
                  <span class="text-xs text-[var(--accent)]">
                    在牌选择器中选择起始牌
                  </span>
                </Show>
                <div class="ml-auto flex gap-1">
                  <Button
                    disabled={props.disabled ?? false}
                    onClick={() => {
                      props.onRepick(index());
                    }}
                    size="sm"
                    variant="ghost"
                  >
                    换牌
                  </Button>
                  <Button
                    disabled={props.disabled ?? false}
                    onClick={() => {
                      props.onRemove(index());
                    }}
                    size="sm"
                    variant="danger"
                  >
                    删除
                  </Button>
                </div>
              </div>
              <div class="flex flex-wrap items-center gap-0.5">
                <For each={meld.tiles}>
                  {tile => <TileView size="sm" tile={tile} />}
                </For>
              </div>
              <Show when={isCalledMeld(meld.kind)}>
                <div class="flex items-center gap-2 text-xs">
                  <span class="text-[var(--text-muted)]">鸣牌来源</span>
                  <Show
                    fallback={
                      <span>
                        {meld.kind === 'chi'
                          ? '上家（固定）'
                          : SEAT_LABELS[meld.from ?? 'east']}
                      </span>
                    }
                    when={meld.kind !== 'chi'}
                  >
                    <select
                      aria-label="鸣牌来源"
                      class="min-h-11 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface-raised)] px-2 text-xs"
                      disabled={props.disabled ?? false}
                      onChange={event => {
                        const from = seatsFor(props.value.rule).find(
                          seat => seat === event.currentTarget.value,
                        );
                        if (from !== undefined) {
                          props.onChangeFrom(index(), from);
                        }
                      }}
                      value={meld.from}
                    >
                      <For each={seatsFor(props.value.rule)}>
                        {seat => (
                          <option value={seat}>
                            {seatRelationLabel(
                              props.value.seatWind,
                              seat,
                              props.value.rule,
                            )}{' '}
                            {SEAT_LABELS[seat]}
                          </option>
                        )}
                      </For>
                    </select>
                  </Show>
                </div>
              </Show>
            </li>
          )}
        </For>
      </ul>
    </Show>
  );
}
