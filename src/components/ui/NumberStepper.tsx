import { onCleanup, type JSX } from 'solid-js';

import { cx } from './cx';
import { stepValue } from './number-stepper';

/** Delay before a held button starts repeating, in milliseconds. */
const REPEAT_DELAY_MS = 400;
/** Interval between repeats while a button stays held, in milliseconds. */
const REPEAT_INTERVAL_MS = 80;

export interface NumberStepperProps {
  class?: string;
  /** Accessible name of the − button; appended to `label`. */
  decreaseLabel: string;
  disabled?: boolean;
  /** Accessible name of the + button; appended to `label`. */
  increaseLabel: string;
  /** Accessible name of the stepper itself. */
  label: string;
  max: number;
  min: number;
  onChange: (value: number) => void;
  /** Increment applied by the buttons; defaults to 1. */
  step?: number;
  /** Short unit rendered after the value, e.g. `点`. */
  unit?: string;
  value: number;
}

/**
 * Bounded integer input with large increment/decrement buttons. Holding a
 * button repeats the step, so reaching a distant value takes one press instead
 * of a press per unit.
 */
function NumberStepper(props: NumberStepperProps): JSX.Element {
  const step = () => props.step ?? 1;
  let timer: number | undefined;

  const stopRepeat = (): void => {
    if (timer !== undefined) {
      window.clearInterval(timer);
      timer = undefined;
    }
  };
  onCleanup(stopRepeat);

  const applyStep = (direction: -1 | 1): void => {
    const next = stepValue(
      props.value,
      direction * step(),
      props.min,
      props.max,
    );
    if (next !== props.value) {
      props.onChange(next);
    }
  };

  /**
   * Pointer presses step on down so the hold delay starts after the first unit
   * already landed; the click that follows carries a press count and is ignored.
   */
  const startRepeat = (
    direction: -1 | 1,
    event: PointerEvent & { currentTarget: HTMLButtonElement },
  ): void => {
    if (event.button !== 0 || event.currentTarget.disabled) {
      return;
    }
    event.currentTarget.setPointerCapture(event.pointerId);
    applyStep(direction);
    stopRepeat();
    timer = window.setTimeout(() => {
      timer = window.setInterval(() => {
        applyStep(direction);
      }, REPEAT_INTERVAL_MS);
    }, REPEAT_DELAY_MS);
  };

  /** Keyboard and assistive activation emits a click without a pointer press. */
  const onActivate = (direction: -1 | 1, event: MouseEvent): void => {
    if (event.detail === 0) {
      applyStep(direction);
    }
  };

  return (
    <div
      aria-label={props.label}
      class={cx('ui-stepper', props.class)}
      role="group"
    >
      <button
        aria-label={`${props.label} ${props.decreaseLabel}`}
        class="ui-stepper-button"
        disabled={(props.disabled ?? false) || props.value <= props.min}
        onClick={event => {
          onActivate(-1, event);
        }}
        onLostPointerCapture={stopRepeat}
        onPointerCancel={stopRepeat}
        onPointerDown={event => {
          startRepeat(-1, event);
        }}
        onPointerUp={stopRepeat}
        type="button"
      >
        −
      </button>
      <output
        aria-atomic="true"
        aria-label={props.label}
        aria-live="polite"
        class="ui-stepper-value"
      >
        {props.value}
        {props.unit === undefined || props.unit === '' ? undefined : (
          <span class="ui-stepper-unit">{props.unit}</span>
        )}
      </output>
      <button
        aria-label={`${props.label} ${props.increaseLabel}`}
        class="ui-stepper-button"
        disabled={(props.disabled ?? false) || props.value >= props.max}
        onClick={event => {
          onActivate(1, event);
        }}
        onLostPointerCapture={stopRepeat}
        onPointerCancel={stopRepeat}
        onPointerDown={event => {
          startRepeat(1, event);
        }}
        onPointerUp={stopRepeat}
        type="button"
      >
        +
      </button>
    </div>
  );
}

export default NumberStepper;
