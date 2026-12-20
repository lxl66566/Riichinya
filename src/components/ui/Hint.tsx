import {
  createEffect,
  createSignal,
  createUniqueId,
  onCleanup,
  onMount,
  type JSX,
} from 'solid-js';

/** Distance kept from the viewport edges when clamping the panel. */
const VIEWPORT_MARGIN = 8;
/** Distance between the panel and the marker. */
const MARKER_GAP = 6;

export interface HintProps {
  /** Explanation revealed while the marker is hovered, focused or tapped. */
  text: string;
}

/**
 * Inline help marker. The panel is fixed-positioned from the marker's viewport
 * rect, because the surrounding forms scroll and would clip an absolutely
 * positioned panel; when there is no room above the marker it flips below.
 * Touch taps toggle the panel because touch browsers do not hover.
 */
function Hint(props: HintProps): JSX.Element {
  const panelId = createUniqueId();
  const [open, setOpen] = createSignal(false);
  const [pinned, setPinned] = createSignal(false);
  let marker: HTMLButtonElement | undefined;
  let panel: HTMLSpanElement | undefined;

  const hide = (): void => {
    setPinned(false);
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

  const toggle = (): void => {
    if (pinned()) {
      hide();
      return;
    }
    setPinned(true);
    show();
  };

  // A panel opened by tap or click stays until the next press outside it or
  // Escape; hover-opened panels close on leave or blur instead.
  const onOutsidePointerDown = (event: PointerEvent): void => {
    if (
      event.target instanceof Node &&
      marker?.contains(event.target) === true
    ) {
      return;
    }
    hide();
  };
  const onEscape = (event: KeyboardEvent): void => {
    if (event.key === 'Escape') {
      // Close the hint before an enclosing dialog handles the same key.
      event.preventDefault();
      hide();
      marker?.focus();
    }
  };

  createEffect(() => {
    if (!open()) {
      return;
    }
    document.addEventListener('pointerdown', onOutsidePointerDown);
    document.addEventListener('keydown', onEscape);
    onCleanup(() => {
      document.removeEventListener('pointerdown', onOutsidePointerDown);
      document.removeEventListener('keydown', onEscape);
    });
  });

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
        aria-describedby={panelId}
        aria-expanded={open()}
        aria-label={props.text}
        class="ui-hint-marker"
        onBlur={hide}
        onClick={toggle}
        onFocus={() => {
          if (!pinned()) {
            show();
          }
        }}
        onPointerEnter={event => {
          if (event.pointerType !== 'touch') {
            show();
          }
        }}
        onPointerLeave={event => {
          if (event.pointerType !== 'touch' && !pinned()) {
            hide();
          }
        }}
        ref={node => {
          marker = node;
        }}
        type="button"
      >
        ?
      </button>
      <span
        class={open() ? 'ui-hint-panel' : 'ui-hint-panel invisible'}
        id={panelId}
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
