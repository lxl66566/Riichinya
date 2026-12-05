import type { JSX } from 'solid-js';

import { cx } from './cx';

export interface NumberStepperProps {
  class?: string;
  /** Accessible name of the − button; appended to `label`. */
  decreaseLabel?: string;
  disabled?: boolean;
  /** Accessible name of the + button; appended to `label`. */
  increaseLabel?: string;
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

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/** Bounded integer input with large increment/decrement buttons. */
function NumberStepper(props: NumberStepperProps): JSX.Element {
  const step = () => props.step ?? 1;

  return (
    <div
      aria-label={props.label}
      class={cx('ui-stepper', props.class)}
      role="group"
    >
      <button
        aria-label={`${props.label} ${props.decreaseLabel ?? '减少'}`}
        class="ui-stepper-button"
        disabled={(props.disabled ?? false) || props.value <= props.min}
        onClick={() => {
          props.onChange(clamp(props.value - step(), props.min, props.max));
        }}
        type="button"
      >
        −
      </button>
      <span class="ui-stepper-value">
        {props.value}
        {props.unit === undefined || props.unit === '' ? undefined : (
          <span class="ui-stepper-unit">{props.unit}</span>
        )}
      </span>
      <button
        aria-label={`${props.label} ${props.increaseLabel ?? '增加'}`}
        class="ui-stepper-button"
        disabled={(props.disabled ?? false) || props.value >= props.max}
        onClick={() => {
          props.onChange(clamp(props.value + step(), props.min, props.max));
        }}
        type="button"
      >
        +
      </button>
    </div>
  );
}

export default NumberStepper;
