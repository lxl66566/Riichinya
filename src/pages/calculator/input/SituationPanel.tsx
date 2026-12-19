import { createMemo, For, Show, type JSX } from 'solid-js';

import { cx } from '../../../components/ui/cx';
import NumberStepper from '../../../components/ui/NumberStepper';
import SegmentedControl from '../../../components/ui/SegmentedControl';
import type { Direction, HandInput, WinMethod } from '../../../core/types';
import {
  seatLabel,
  seatRelationLabel,
  winMethodLabel,
} from '../../../i18n/terms';
import { useMessages } from '../../../i18n/use-messages';
import { getSettingsStore } from '../../../store/settings';
import { discarderSeats, kamichaOf, seatRelation, seatsFor } from './seats';
import {
  MAX_HONBA,
  MAX_KITA,
  MAX_RIICHI_STICKS,
  type RiichiMode,
  type SituationHint,
  type SituationOption,
  type SituationPatch,
  riichiMode,
  situationOptionStates,
} from './situation';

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
      <span class="w-11 shrink-0 text-xs font-semibold whitespace-nowrap text-[var(--text-muted)]">
        {props.label}
      </span>
      {props.children}
    </div>
  );
}

/**
 * Common situation chips and steppers, with the occasional wins folded into a
 * disclosure: most hands only need the seats, the win method, riichi and the
 * counters.
 */
function SituationPanel(props: SituationPanelProps): JSX.Element {
  const settings = getSettingsStore();
  const t = useMessages();
  const locale = (): 'ja' | 'zh' => settings.value().locale;
  // One map for every chip and hint so the factory runs once per hand change.
  const states = createMemo(() => situationOptionStates(props.value));
  const optionState = (key: SituationOption) => states()[key];
  const blocked = (key: SituationOption, active: boolean): boolean =>
    (props.disabled ?? false) || (optionState(key).disabled && !active);
  const hintText = (hint: SituationHint): string =>
    ({
      'chankan-houtei': t().hintChankanHoutei,
      'chankan-rinshan': t().hintChankanRinshan,
      'chiihou-dealer': t().hintChiihouDealer,
      'haitei-houtei': t().hintHaiteiHoutei,
      'ippatsu-kita': t().hintIppatsuKita,
      'ippatsu-tenhou': t().hintIppatsuTenhou,
      'riichi-open-hand': t().hintRiichiOpenHand,
      'riichi-tenhou': t().hintRiichiTenhou,
      'rinshan-kan': t().hintRinshanKan,
      'tenhou-dealer': t().hintTenhouDealer,
      'tenhou-meld': t().hintTenhouMeld,
    })[hint];
  const hints = (): string[] =>
    [
      ...new Set(
        Object.values(states())
          .map(state => (state.disabled ? state.hint : undefined))
          .filter((hint): hint is SituationHint => hint !== undefined),
      ),
    ].map(hint => hintText(hint));
  const patch = (next: SituationPatch): void => {
    props.onPatch(next);
  };
  const discarders = (): Direction[] =>
    discarderSeats(props.value.seatWind, props.value.rule);
  const discarderValue = (): Direction =>
    props.value.from ?? kamichaOf(props.value.seatWind, props.value.rule);
  const lockedHonba = (): boolean => props.value.tenhou || props.value.chiihou;
  /** Hint shown next to a toggle that cannot combine with the current state. */
  const specialHint = (key: SituationOption): string | undefined => {
    const hint = optionState(key).hint;
    return hint === undefined ? undefined : hintText(hint);
  };

  const riichiOptions = (): readonly { label: string; value: RiichiMode }[] => [
    { label: t().riichiNone, value: 'none' },
    { label: t().riichi, value: 'riichi' },
    { label: t().riichiDouble, value: 'double' },
  ];
  const winOptions = (): readonly { label: string; value: WinMethod }[] => [
    { label: winMethodLabel('ron', locale()), value: 'ron' },
    { label: winMethodLabel('tsumo', locale()), value: 'tsumo' },
  ];

  return (
    <section
      aria-label={t().situationTitle}
      class="flex flex-col gap-2 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface-raised)] p-3"
    >
      <h2 class="m-0 text-sm font-semibold">{t().situationTitle}</h2>

      <Field label={t().seatWind}>
        <SegmentedControl
          label={t().seatWind}
          onChange={seat => {
            patch({ seatWind: seat });
          }}
          options={seatsFor(props.value.rule).map(seat => ({
            label: seatLabel(seat, locale()),
            value: seat,
          }))}
          value={props.value.seatWind}
        />
      </Field>

      <Field label={t().roundWind}>
        <SegmentedControl
          label={t().roundWind}
          onChange={wind => {
            patch({ roundWind: wind });
          }}
          options={(['east', 'south', 'west'] as const).map(wind => ({
            label: seatLabel(wind, locale()),
            value: wind,
          }))}
          value={props.value.roundWind}
        />
      </Field>

      <Field label={t().winGroup}>
        <SegmentedControl
          label={t().winMethodGroup}
          onChange={method => {
            patch({ winMethod: method });
          }}
          options={winOptions()}
          value={props.value.winMethod}
        />
        <Show when={props.value.winMethod === 'ron'}>
          <label class="flex items-center gap-1 text-xs text-[var(--text-muted)]">
            {t().discarder}
            <select
              aria-label={t().discarder}
              class="ui-field text-xs"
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
                      seatRelation(
                        props.value.seatWind,
                        seat,
                        props.value.rule,
                      ),
                      locale(),
                    )}{' '}
                    {seatLabel(seat, locale())}
                  </option>
                )}
              </For>
            </select>
          </label>
        </Show>
      </Field>

      <Field label={t().riichi}>
        <SegmentedControl
          label={t().riichi}
          onChange={mode => {
            patch({ riichiMode: mode });
          }}
          options={riichiOptions().map(option => ({
            ...option,
            disabled: option.value !== 'none' && blocked('riichi', false),
          }))}
          value={riichiMode(props.value)}
        />
        <Show when={riichiMode(props.value) !== 'none'}>
          <ToggleChip
            active={props.value.ippatsu}
            disabled={blocked('ippatsu', props.value.ippatsu)}
            hint={specialHint('ippatsu')}
            label={t().ippatsu}
            onToggle={() => {
              patch({ ippatsu: !props.value.ippatsu });
            }}
          />
        </Show>
      </Field>

      <div class="flex flex-wrap items-center gap-2">
        <Field label={t().honba}>
          <NumberStepper
            decreaseLabel={t().stepperDecrease}
            disabled={(props.disabled ?? false) || lockedHonba()}
            increaseLabel={t().stepperIncrease}
            label={t().honba}
            max={MAX_HONBA}
            min={0}
            onChange={honba => {
              patch({ honba });
            }}
            value={props.value.honba}
          />
        </Field>
        <Field label={t().riichiSticks}>
          <NumberStepper
            decreaseLabel={t().stepperDecrease}
            disabled={props.disabled ?? false}
            increaseLabel={t().stepperIncrease}
            label={t().riichiSticks}
            max={MAX_RIICHI_STICKS}
            min={0}
            onChange={riichiSticks => {
              patch({ riichiSticks });
            }}
            value={props.value.riichiSticks}
          />
        </Field>
        <Show when={props.value.rule === 'sanma'}>
          <Field label={t().kita}>
            <NumberStepper
              decreaseLabel={t().stepperDecrease}
              disabled={props.disabled ?? false}
              increaseLabel={t().stepperIncrease}
              label={t().kita}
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

      <Show when={lockedHonba()}>
        <p class="m-0 text-xs text-[var(--text-muted)]">
          {t().hintTenhouHonba}
        </p>
      </Show>

      <details>
        <summary class="cursor-pointer text-xs font-semibold text-[var(--text-muted)]">
          {t().situationSpecial} / {t().situationYakuman}
        </summary>
        <div class="flex flex-col gap-2 pt-2">
          <div class="flex flex-wrap gap-1">
            <ToggleChip
              active={props.value.rinshan}
              disabled={blocked('rinshan', props.value.rinshan)}
              hint={specialHint('rinshan')}
              label={t().specialRinshan}
              onToggle={() => {
                patch({ rinshan: !props.value.rinshan });
              }}
            />
            <ToggleChip
              active={props.value.chankan}
              disabled={blocked('chankan', props.value.chankan)}
              hint={specialHint('chankan')}
              label={t().specialChankan}
              onToggle={() => {
                patch({ chankan: !props.value.chankan });
              }}
            />
            <ToggleChip
              active={props.value.haitei}
              disabled={blocked('haitei', props.value.haitei)}
              hint={specialHint('haitei')}
              label={t().specialHaitei}
              onToggle={() => {
                patch({ haitei: !props.value.haitei });
              }}
            />
            <ToggleChip
              active={props.value.houtei}
              disabled={blocked('houtei', props.value.houtei)}
              hint={specialHint('houtei')}
              label={t().specialHoutei}
              onToggle={() => {
                patch({ houtei: !props.value.houtei });
              }}
            />
            <ToggleChip
              active={props.value.tenhou}
              disabled={blocked('tenhou', props.value.tenhou)}
              hint={specialHint('tenhou')}
              label={t().specialTenhou}
              onToggle={() => {
                patch({ tenhou: !props.value.tenhou });
              }}
            />
            <ToggleChip
              active={props.value.chiihou}
              disabled={blocked('chiihou', props.value.chiihou)}
              hint={specialHint('chiihou')}
              label={t().specialChiihou}
              onToggle={() => {
                patch({ chiihou: !props.value.chiihou });
              }}
            />
          </div>

          <Show when={hints().length > 0}>
            <ul class="m-0 flex list-none flex-col gap-0.5 p-0 text-xs text-[var(--text-muted)]">
              <For each={hints()}>{hint => <li>{hint}</li>}</For>
            </ul>
          </Show>
        </div>
      </details>
    </section>
  );
}

function ToggleChip(props: ToggleChipProps): JSX.Element {
  return (
    <button
      aria-pressed={props.active}
      class={cx(
        'min-h-[var(--touch-target)] rounded-[var(--radius-pill)] border px-3 text-sm font-semibold',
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

export default SituationPanel;
