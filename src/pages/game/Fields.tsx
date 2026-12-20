import { createUniqueId, Show, type JSX } from 'solid-js';

import Hint from '../../components/ui/Hint';
import { normalizeIntegerText } from './deltas';

export interface PointsFieldProps {
  /** Focuses the input when its dialog opens. */
  autofocus?: boolean;
  /** Explanation revealed by the `?` marker next to the label. */
  hint?: string;
  label: string;
  onChange: (value: string) => void;
  value: string;
}

export interface TextFieldProps {
  label: string;
  onChange: (value: string) => void;
  placeholder?: string;
  value: string;
}

/**
 * Whole-point input. The value stays a string so partial edits such as `-`
 * survive; callers parse with `parseIntegerInput` on submit. A text input keeps
 * the minus key, which `type="number"` keypads often hide although negative
 * deltas are normal input.
 *
 * The label is linked by id rather than wrapping the input, so the hint marker
 * can sit outside the label: a button nested in a label forwards its clicks to
 * the input.
 */
export function PointsField(props: PointsFieldProps): JSX.Element {
  const id = createUniqueId();
  return (
    <div class="game-field">
      <span class="game-field-label">
        <label for={id}>{props.label}</label>
        <Show when={props.hint}>{hint => <Hint text={hint()} />}</Show>
      </span>
      <input
        autocomplete="off"
        autofocus={props.autofocus}
        class="ui-field tabular-nums"
        id={id}
        inputmode="text"
        onInput={event => {
          props.onChange(normalizeIntegerText(event.currentTarget.value));
        }}
        pattern="[+\-]?[0-9]*"
        type="text"
        value={props.value}
      />
    </div>
  );
}

/** Labelled single-line text input; layout comes from the parent's gap. */
export function TextField(props: TextFieldProps): JSX.Element {
  return (
    <label class="game-field">
      <span class="game-field-label">{props.label}</span>
      <input
        class="ui-field"
        onInput={event => {
          props.onChange(event.currentTarget.value);
        }}
        placeholder={props.placeholder}
        type="text"
        value={props.value}
      />
    </label>
  );
}
