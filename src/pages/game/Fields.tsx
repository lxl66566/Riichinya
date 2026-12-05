import { type JSX } from 'solid-js';

export interface PointsFieldProps {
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
 * survive; callers parse with `parseIntegerInput` on submit.
 */
export function PointsField(props: PointsFieldProps): JSX.Element {
  return (
    <label class="game-field">
      <span class="game-field-label">{props.label}</span>
      <input
        class="game-input"
        inputmode="numeric"
        onChange={event => {
          props.onChange(event.currentTarget.value);
        }}
        type="number"
        value={props.value}
      />
    </label>
  );
}

/** Labelled single-line text input; layout comes from the parent's gap. */
export function TextField(props: TextFieldProps): JSX.Element {
  return (
    <label class="game-field">
      <span class="game-field-label">{props.label}</span>
      <input
        class="game-input"
        onChange={event => {
          props.onChange(event.currentTarget.value);
        }}
        placeholder={props.placeholder}
        type="text"
        value={props.value}
      />
    </label>
  );
}
