import { For, type JSX } from 'solid-js';

import { cx } from './cx';

export interface SegmentedControlProps<TValue extends string> {
  class?: string;
  /** Accessible name of the whole group. */
  label: string;
  onChange: (value: TValue) => void;
  options: readonly SegmentedOption<TValue>[];
  value: TValue;
}

export interface SegmentedOption<TValue extends string> {
  disabled?: boolean;
  label: string;
  value: TValue;
}

/**
 * Single-choice control for two to five short options. Generic over the value
 * union so callers keep exhaustive switch checking on `onChange`.
 */
export function SegmentedControl<TValue extends string>(
  props: SegmentedControlProps<TValue>,
): JSX.Element {
  return (
    <div
      aria-label={props.label}
      class={cx('ui-segmented', props.class)}
      role="group"
    >
      <For each={props.options}>
        {option => (
          <button
            aria-pressed={props.value === option.value}
            class="ui-segmented-item"
            disabled={option.disabled}
            onClick={() => {
              props.onChange(option.value);
            }}
            type="button"
          >
            {option.label}
          </button>
        )}
      </For>
    </div>
  );
}

export default SegmentedControl;
