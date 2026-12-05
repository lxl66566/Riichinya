import { For, Show, type JSX } from 'solid-js';

import { cx } from '../../../components/ui/cx';
import NumberStepper from '../../../components/ui/NumberStepper';
import SegmentedControl from '../../../components/ui/SegmentedControl';
import type { Direction, HandInput, WinMethod } from '../../../core/types';
import {
  MAX_HONBA,
  MAX_KITA,
  MAX_RIICHI_STICKS,
  SEAT_LABELS,
  type RiichiMode,
  type SituationOption,
  type SituationPatch,
  discarderSeats,
  kamichaOf,
  riichiMode,
  seatRelationLabel,
  seatsFor,
  situationOptionStates,
} from './hand';

export interface SituationPanelProps {
  disabled?: boolean;
  onPatch: (patch: SituationPatch) => void;
  value: HandInput;
}

interface ToggleChipProps {
  active: boolean;
  disabled?: boolean;
  hint?: string;
  label: string;
  onToggle: () => void;
}

function Field(props: { children?: JSX.Element; label: string }): JSX.Element {
  return (
    <div class="flex flex-wrap items-center gap-2">
      <span class="w-11 shrink-0 text-xs font-semibold text-[var(--text-muted)]">
        {props.label}
      </span>
      {props.children}
    </div>
  );
}

function ToggleChip(props: ToggleChipProps): JSX.Element {
  return (
    <button
      aria-pressed={props.active}
      class={cx(
        'min-h-11 rounded-[var(--radius-pill)] border px-3 text-sm font-semibold',
        props.active
          ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
          : 'border-[var(--border)] bg-[var(--surface-raised)] text-[var(--text-muted)]',
      )}
      disabled={props.disabled}
      onClick={() => {
        props.onToggle();
      }}
      title={props.hint}
      type="button"
    >
      {props.label}
    </button>
  );
}

const RIICHI_OPTIONS: readonly { label: string; value: RiichiMode }[] = [
  { label: 'なし', value: 'none' },
  { label: '立直', value: 'riichi' },
  { label: 'ダブル', value: 'double' },
];

const WIN_OPTIONS: readonly { label: string; value: WinMethod }[] = [
  { label: 'ロン', value: 'ron' },
  { label: 'ツモ', value: 'tsumo' },
];

/** Compact situation chips, steppers and the caller select for ron. */
function SituationPanel(props: SituationPanelProps): JSX.Element {
  const optionState = (key: SituationOption) =>
    situationOptionStates(props.value)[key];
  const blocked = (key: SituationOption, active: boolean): boolean =>
    (props.disabled ?? false) || (optionState(key).disabled && !active);
  const hints = (): string[] => [
    ...new Set(
      Object.values(situationOptionStates(props.value))
        .map(state => (state.disabled ? state.hint : undefined))
        .filter((hint): hint is string => hint !== undefined),
    ),
  ];
  const patch = (next: SituationPatch): void => {
    props.onPatch(next);
  };
  const discarders = (): Direction[] =>
    discarderSeats(props.value.seatWind, props.value.rule);
  const discarderValue = (): Direction =>
    props.value.from ?? kamichaOf(props.value.seatWind, props.value.rule);
  const lockedHonba = (): boolean => props.value.tenhou || props.value.chiihou;

  return (
    <section
      aria-label="和了状况"
      class="flex flex-col gap-2 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface-raised)] p-3"
    >
      <h2 class="m-0 text-sm font-semibold">和了状况</h2>

      <Field label="自風">
        <SegmentedControl
          label="自風"
          onChange={seat => {
            patch({ seatWind: seat });
          }}
          options={seatsFor(props.value.rule).map(seat => ({
            label: SEAT_LABELS[seat],
            value: seat,
          }))}
          value={props.value.seatWind}
        />
      </Field>

      <Field label="場風">
        <SegmentedControl
          label="場風"
          onChange={wind => {
            patch({ roundWind: wind });
          }}
          options={(['east', 'south', 'west'] as const).map(wind => ({
            label: SEAT_LABELS[wind],
            value: wind,
          }))}
          value={props.value.roundWind}
        />
      </Field>

      <Field label="和了">
        <SegmentedControl
          label="和了方法"
          onChange={method => {
            patch({ winMethod: method });
          }}
          options={WIN_OPTIONS}
          value={props.value.winMethod}
        />
        <Show when={props.value.winMethod === 'ron'}>
          <label class="flex items-center gap-1 text-xs text-[var(--text-muted)]">
            放铳家
            <select
              class="min-h-11 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface-raised)] px-2 text-xs"
              disabled={props.disabled ?? false}
              onChange={event => {
                const from = discarders().find(
                  seat => seat === event.currentTarget.value,
                );
                if (from !== undefined) {
                  patch({ from });
                }
              }}
              value={discarderValue()}
            >
              <For each={discarders()}>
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
          </label>
        </Show>
      </Field>

      <Field label="立直">
        <SegmentedControl
          label="立直"
          onChange={mode => {
            patch({ riichiMode: mode });
          }}
          options={RIICHI_OPTIONS.map(option => ({
            ...option,
            disabled: option.value !== 'none' && blocked('riichi', false),
          }))}
          value={riichiMode(props.value)}
        />
        <ToggleChip
          active={props.value.ippatsu}
          disabled={blocked('ippatsu', props.value.ippatsu)}
          hint={optionState('ippatsu').hint}
          label="一発"
          onToggle={() => {
            patch({ ippatsu: !props.value.ippatsu });
          }}
        />
      </Field>

      <Field label="特殊">
        <div class="flex flex-wrap gap-1">
          <ToggleChip
            active={props.value.rinshan}
            disabled={blocked('rinshan', props.value.rinshan)}
            hint={optionState('rinshan').hint}
            label="嶺上開花"
            onToggle={() => {
              patch({ rinshan: !props.value.rinshan });
            }}
          />
          <ToggleChip
            active={props.value.chankan}
            disabled={blocked('chankan', props.value.chankan)}
            hint={optionState('chankan').hint}
            label="槍槓"
            onToggle={() => {
              patch({ chankan: !props.value.chankan });
            }}
          />
          <ToggleChip
            active={props.value.haitei}
            disabled={blocked('haitei', props.value.haitei)}
            hint={optionState('haitei').hint}
            label="海底摸月"
            onToggle={() => {
              patch({ haitei: !props.value.haitei });
            }}
          />
          <ToggleChip
            active={props.value.houtei}
            disabled={blocked('houtei', props.value.houtei)}
            hint={optionState('houtei').hint}
            label="河底撈魚"
            onToggle={() => {
              patch({ houtei: !props.value.houtei });
            }}
          />
        </div>
      </Field>

      <Field label="役満">
        <div class="flex flex-wrap gap-1">
          <ToggleChip
            active={props.value.tenhou}
            disabled={blocked('tenhou', props.value.tenhou)}
            hint={optionState('tenhou').hint}
            label="天和"
            onToggle={() => {
              patch({ tenhou: !props.value.tenhou });
            }}
          />
          <ToggleChip
            active={props.value.chiihou}
            disabled={blocked('chiihou', props.value.chiihou)}
            hint={optionState('chiihou').hint}
            label="地和"
            onToggle={() => {
              patch({ chiihou: !props.value.chiihou });
            }}
          />
        </div>
      </Field>

      <div class="flex flex-wrap items-center gap-2">
        <Field label="本場">
          <NumberStepper
            disabled={(props.disabled ?? false) || lockedHonba()}
            label="本场"
            max={MAX_HONBA}
            min={0}
            onChange={honba => {
              patch({ honba });
            }}
            value={props.value.honba}
          />
        </Field>
        <Field label="供托">
          <NumberStepper
            disabled={props.disabled ?? false}
            label="供托"
            max={MAX_RIICHI_STICKS}
            min={0}
            onChange={riichiSticks => {
              patch({ riichiSticks });
            }}
            value={props.value.riichiSticks}
          />
        </Field>
        <Show when={props.value.rule === 'sanma'}>
          <Field label="抜き北">
            <NumberStepper
              disabled={props.disabled ?? false}
              label="抜き北"
              max={MAX_KITA}
              min={0}
              onChange={kita => {
                patch({ kita });
              }}
              value={props.value.kita}
            />
          </Field>
        </Show>
      </div>

      <Show when={hints().length > 0}>
        <ul class="m-0 flex list-none flex-col gap-0.5 p-0 text-xs text-[var(--text-muted)]">
          <For each={hints()}>{hint => <li>{hint}</li>}</For>
        </ul>
      </Show>
      <Show when={lockedHonba()}>
        <p class="m-0 text-xs text-[var(--text-muted)]">天和/地和仅本场 0</p>
      </Show>
    </section>
  );
}

export default SituationPanel;
