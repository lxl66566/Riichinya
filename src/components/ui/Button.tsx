import { type JSX } from 'solid-js';

import { cx } from './cx';

export interface ButtonProps {
  /** Accessible name; required when the button holds an icon only. */
  ariaLabel?: string;
  children?: JSX.Element;
  class?: string;
  disabled?: boolean;
  onClick?: (event: MouseEvent) => void;
  /** Affects padding and font size only; every size keeps a 44px touch target. */
  size?: ButtonSize;
  /** Defaults to `button`, so a button inside a form never submits it. */
  type?: 'button' | 'reset' | 'submit';
  variant?: ButtonVariant;
}

export type ButtonSize = 'lg' | 'md' | 'sm';

/** `primary` for the main action, `ghost` for secondary, `danger` to destroy. */
export type ButtonVariant = 'danger' | 'ghost' | 'primary';

function Button(props: ButtonProps): JSX.Element {
  return (
    <button
      aria-label={props.ariaLabel}
      class={cx(
        'ui-button',
        `ui-button--${props.variant ?? 'primary'}`,
        `ui-button--${props.size ?? 'md'}`,
        props.class,
      )}
      disabled={props.disabled}
      onClick={event => {
        props.onClick?.(event);
      }}
      type={props.type ?? 'button'}
    >
      {props.children}
    </button>
  );
}

export default Button;
