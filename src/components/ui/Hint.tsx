import { createSignal, onCleanup, onMount, type JSX } from 'solid-js';

/** Distance kept from the viewport edges when clamping the panel. */
const VIEWPORT_MARGIN = 8;
/** Distance between the panel and the marker. */
const MARKER_GAP = 6;

export interface HintProps {
  /** Explanation revealed while the marker is hovered or focused. */
  text: string;
}

/**
 * Inline help marker. The panel is fixed-positioned from the marker's viewport
 * rect, because the surrounding forms scroll and would clip an absolutely
 * positioned panel; when there is no room above the marker it flips below.
 */
function Hint(props: HintProps): JSX.Element {
  const [open, setOpen] = createSignal(false);
  let marker: HTMLButtonElement | undefined;
  let panel: HTMLSpanElement | undefined;

  const hide = (): void => {
    setOpen(false);
  };

  const show = (): void => {
    const anchor = marker;
    const box = panel;
    if (!anchor || !box) {
      return;
    }
    const rect = anchor.getBoundingClientRect();
    const width = box.offsetWidth;
    const height = box.offsetHeight;
    const left = Math.min(
      Math.max(rect.left, VIEWPORT_MARGIN),
      Math.max(VIEWPORT_MARGIN, window.innerWidth - width - VIEWPORT_MARGIN),
    );
    const above = rect.top - height - MARKER_GAP;
    const top = Math.max(
      VIEWPORT_MARGIN,
      Math.min(
        above >= VIEWPORT_MARGIN ? above : rect.bottom + MARKER_GAP,
        window.innerHeight - height - VIEWPORT_MARGIN,
      ),
    );
    box.style.left = `${String(left)}px`;
    box.style.top = `${String(top)}px`;
    setOpen(true);
  };

  onMount(() => {
    // A fixed panel would hang behind the marker when the form scrolls.
    window.addEventListener('scroll', hide, true);
  });
  onCleanup(() => {
    window.removeEventListener('scroll', hide, true);
  });

  return (
    <>
      <button
        aria-label={props.text}
        class="ui-hint-marker"
        onBlur={hide}
        onFocus={show}
        onPointerEnter={show}
        onPointerLeave={hide}
        ref={node => {
          marker = node;
        }}
        type="button"
      >
        ?
      </button>
      <span
        aria-hidden="true"
        class={open() ? 'ui-hint-panel' : 'ui-hint-panel invisible'}
        ref={node => {
          panel = node;
        }}
      >
        {props.text}
      </span>
    </>
  );
}

export default Hint;
