import { For, type JSX } from 'solid-js';

import { cx } from './cx';
import { rovingIndex } from './roving';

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
 * union so callers keep exhaustive switch checking on `onChange`. The group is
 * one tab stop: arrows move through enabled options and select them.
 */
export function SegmentedControl<TValue extends string>(
  props: SegmentedControlProps<TValue>,
): JSX.Element {
  let groupElement: HTMLDivElement | undefined;

  const enabledIndexes = (): number[] =>
    props.options.flatMap((option, index) =>
      option.disabled === true ? [] : [index],
    );
  const focusIndex = (): number => {
    const selected = props.options.findIndex(
      option => option.value === props.value && option.disabled !== true,
    );
    return selected >= 0 ? selected : (enabledIndexes()[0] ?? -1);
  };
  const focusOption = (index: number): void => {
    groupElement
      ?.querySelectorAll<HTMLButtonElement>('.ui-segmented-item')
      [index]?.focus();
  };
  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.altKey || event.ctrlKey || event.metaKey) {
      return;
    }
    const current = props.options.findIndex(
      option => option.value === props.value,
    );
    const next = rovingIndex(enabledIndexes(), current, event.key);
    const option = next === undefined ? undefined : props.options[next];
    if (next === undefined || option === undefined) {
      return;
    }
    event.preventDefault();
    if (option.value !== props.value) {
      props.onChange(option.value);
    }
    // Options may be rebuilt by the parent; focus the option after the update.
    queueMicrotask(() => {
      focusOption(next);
    });
  };

  return (
    <div
      aria-label={props.label}
      class={cx('ui-segmented', props.class)}
      onKeyDown={onKeyDown}
      ref={node => {
        groupElement = node;
      }}
      role="group"
    >
      <For each={props.options}>
        {(option, index) => (
          <button
            aria-pressed={props.value === option.value}
            class="ui-segmented-item"
            disabled={option.disabled}
            onClick={() => {
              props.onChange(option.value);
            }}
            tabIndex={index() === focusIndex() ? 0 : -1}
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
