import { For, type JSX } from 'solid-js';

import { cx } from './cx';
import { rovingIndex } from './roving';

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
 * itself, so no `tab`/`tablist` roles or `aria-controls` are claimed. The group
 * is one tab stop: left/right and Home/End move through the items.
 */
export function Tabs<TId extends string>(props: TabsProps<TId>): JSX.Element {
  let groupElement: HTMLDivElement | undefined;
  const activeIndex = (): number => {
    const index = props.items.findIndex(item => item.id === props.active);
    return index >= 0 ? index : 0;
  };
  const focusTab = (index: number): void => {
    groupElement
      ?.querySelectorAll<HTMLButtonElement>('.ui-tab')
      [index]?.focus();
  };
  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.altKey || event.ctrlKey || event.metaKey) {
      return;
    }
    const indexes = props.items.map((_, index) => index);
    const next = rovingIndex(indexes, activeIndex(), event.key);
    const item = next === undefined ? undefined : props.items[next];
    if (next === undefined || item === undefined) {
      return;
    }
    event.preventDefault();
    if (item.id !== props.active) {
      props.onChange(item.id);
    }
    // Items may be rebuilt by the parent; focus the item after the update.
    queueMicrotask(() => {
      focusTab(next);
    });
  };

  return (
    <div
      aria-label={props.label}
      class={cx('ui-tabs', props.class)}
      onKeyDown={onKeyDown}
      ref={node => {
        groupElement = node;
      }}
      role="group"
    >
      <For each={props.items}>
        {(item, index) => (
          <button
            aria-pressed={props.active === item.id}
            class="ui-tab"
            onClick={() => {
              props.onChange(item.id);
            }}
            tabIndex={index() === activeIndex() ? 0 : -1}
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
