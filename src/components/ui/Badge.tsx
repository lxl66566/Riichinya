import { type JSX } from 'solid-js';

import { cx } from './cx';

export interface BadgeProps {
  children?: JSX.Element;
  tone?: BadgeTone;
}

export type BadgeTone = 'accent' | 'danger' | 'neutral' | 'success';

/** Small inline status label; layout comes from the parent's gap. */
function Badge(props: BadgeProps): JSX.Element {
  return (
    <span class={cx('ui-badge', `ui-badge--${props.tone ?? 'neutral'}`)}>
      {props.children}
    </span>
  );
}

export default Badge;
