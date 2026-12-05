import { For, type JSX } from 'solid-js';

import { cx } from './cx';

export interface TabItem<TId extends string> {
  id: TId;
  label: string;
}

export interface TabsProps<TId extends string> {
  active: TId;
  class?: string;
  /** Tab ids in display order. */
  items: readonly TabItem<TId>[];
  /** Accessible name of the tab list. */
  label: string;
  onChange: (id: TId) => void;
}

/** Tab list only; the caller renders the panel and links it by content. */
export function Tabs<TId extends string>(props: TabsProps<TId>): JSX.Element {
  return (
    <div
      aria-label={props.label}
      class={cx('ui-tabs', props.class)}
      role="tablist"
    >
      <For each={props.items}>
        {item => (
          <button
            aria-selected={props.active === item.id}
            class="ui-tab"
            onClick={() => {
              props.onChange(item.id);
            }}
            role="tab"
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
