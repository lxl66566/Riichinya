import { For, type JSX } from 'solid-js';

import { cx } from './cx';

export interface TabItem<TId extends string> {
  id: TId;
  label: string;
}

export interface TabsProps<TId extends string> {
  active: TId;
  class?: string;
  /** Item ids in display order. */
  items: readonly TabItem<TId>[];
  /** Accessible name of the button group. */
  label: string;
  onChange: (id: TId) => void;
}

/**
 * Button group for switching the visible item; the caller swaps the panel
 * itself, so no `tab`/`tablist` roles or `aria-controls` are claimed.
 */
export function Tabs<TId extends string>(props: TabsProps<TId>): JSX.Element {
  return (
    <div
      aria-label={props.label}
      class={cx('ui-tabs', props.class)}
      role="group"
    >
      <For each={props.items}>
        {item => (
          <button
            aria-pressed={props.active === item.id}
            class="ui-tab"
            onClick={() => {
              props.onChange(item.id);
            }}
            type="button"
          >
            {item.label}
          </button>
        )}
      </For>
    </div>
  );
}

export default Tabs;
