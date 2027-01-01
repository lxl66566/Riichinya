import { For, createMemo, createSignal, untrack, type JSX } from 'solid-js';

import Button from '../../components/ui/Button';
import Dialog from '../../components/ui/Dialog';
import NumberStepper from '../../components/ui/NumberStepper';
import SegmentedControl, {
  type SegmentedOption,
} from '../../components/ui/SegmentedControl';
import {
  RULE_WIND_CYCLES,
  WIND_CYCLE_WINDS,
  type WindCycle,
} from '../../core/rules';
import type { Direction } from '../../core/types';
import { seatLabel } from '../../i18n/terms';
import { useLocale, useMessages } from '../../i18n/use-messages';
import {
  MAX_HONBA,
  RULE_PLAYER_COUNT,
  type Session,
  type SessionStatePatch,
  sessionSeatList,
} from '../../store/sessions';

export interface RoundStateDialogProps {
  onClose: () => void;
  /** Returns an error message, or undefined when the store accepted the patch. */
  onSubmit: (patch: SessionStatePatch) => string | undefined;
  session: Session;
}

/** Corrects the current wind cycle, dealer, round wind, hand number and honba. */
function RoundStateDialog(props: RoundStateDialogProps): JSX.Element {
  const t = useMessages();
  const locale = useLocale();
  const stored = untrack(() => props.session);
  const [windCycle, setWindCycle] = createSignal<WindCycle>(stored.windCycle);
  const [roundWind, setRoundWind] = createSignal<Direction>(stored.roundWind);
  const [roundNumber, setRoundNumber] = createSignal(stored.roundNumber);
  const [honba, setHonba] = createSignal(stored.honba);
  const [dealerPlayerId, setDealerPlayerId] = createSignal(
    stored.dealerPlayerId,
  );
  const [error, setError] = createSignal('');

  const cycleOptions = createMemo<readonly SegmentedOption<WindCycle>[]>(() =>
    RULE_WIND_CYCLES[props.session.rule].map(cycle => ({
      label: t().windCycleName(cycle),
      value: cycle,
    })),
  );
  const windOptions = createMemo<readonly SegmentedOption<Direction>[]>(() =>
    WIND_CYCLE_WINDS[windCycle()].map(wind => ({
      label: seatLabel(wind, locale()),
      value: wind,
    })),
  );
  const dealerOptions = createMemo<readonly SegmentedOption<string>[]>(() =>
    props.session.players.map(player => ({
      label: player.name,
      value: player.id,
    })),
  );
  const preview = createMemo(() =>
    sessionSeatList({
      ...props.session,
      dealerPlayerId: dealerPlayerId(),
      honba: honba(),
      roundNumber: roundNumber(),
      roundWind: roundWind(),
      windCycle: windCycle(),
    }),
  );

  const submit = () => {
    const failure = props.onSubmit({
      dealerPlayerId: dealerPlayerId(),
      honba: honba(),
      roundNumber: roundNumber(),
      roundWind: roundWind(),
      windCycle: windCycle(),
    });
    if (failure === undefined) {
      props.onClose();
    } else {
      setError(failure);
    }
  };

  return (
    <Dialog
      actions={
        <>
          <Button onClick={props.onClose} variant="ghost">
            {t().cancel}
          </Button>
          <Button onClick={submit}>{t().save}</Button>
        </>
      }
      onClose={props.onClose}
      open
      title={t().roundStateAdjust}
    >
      <div class="game-form">
        <div class="game-field">
          <span class="game-field-label">{t().windCycle}</span>
          <SegmentedControl
            label={t().windCycle}
            onChange={value => {
              setWindCycle(value);
              const winds = WIND_CYCLE_WINDS[value];
              if (!winds.includes(roundWind())) {
                setRoundWind(winds[0] ?? roundWind());
              }
              setError('');
            }}
            options={cycleOptions()}
            value={windCycle()}
          />
        </div>
        <div class="game-field">
          <span class="game-field-label">{t().roundWind}</span>
          <SegmentedControl
            label={t().roundWind}
            onChange={value => {
              setRoundWind(value);
              setError('');
            }}
            options={windOptions()}
            value={roundWind()}
          />
        </div>
        <div class="game-field-row">
          <div class="game-field">
            <span class="game-field-label">{t().roundNumberField}</span>
            <NumberStepper
              decreaseLabel={t().stepperDecrease}
              increaseLabel={t().stepperIncrease}
              label={t().roundNumberField}
              max={RULE_PLAYER_COUNT[props.session.rule]}
              min={1}
              onChange={value => {
                setRoundNumber(value);
                setError('');
              }}
              value={roundNumber()}
            />
          </div>
          <div class="game-field">
            <span class="game-field-label">{t().honba}</span>
            <NumberStepper
              decreaseLabel={t().stepperDecrease}
              increaseLabel={t().stepperIncrease}
              label={t().honba}
              max={MAX_HONBA}
              min={0}
              onChange={value => {
                setHonba(value);
                setError('');
              }}
              value={honba()}
            />
          </div>
        </div>
        <div class="game-field">
          <span class="game-field-label">{t().shareDealer}</span>
          <SegmentedControl
            label={t().shareDealer}
            onChange={value => {
              setDealerPlayerId(value);
              setError('');
            }}
            options={dealerOptions()}
            value={dealerPlayerId()}
          />
        </div>
        <div
          aria-label={t().roundStateSeats}
          class="flex flex-wrap gap-1.5"
          role="group"
        >
          <For each={preview()}>
            {item => (
              <span class="game-chip game-chip--neutral">
                <span class="opacity-80">
                  {seatLabel(item.direction, locale())}
                </span>
                <span>{item.player.name}</span>
              </span>
            )}
          </For>
        </div>
        {error() === '' ? undefined : <p class="game-form-error">{error()}</p>}
      </div>
    </Dialog>
  );
}

export default RoundStateDialog;
