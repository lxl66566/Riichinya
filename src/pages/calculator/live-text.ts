import { createEffect, createSignal, onCleanup, type Accessor } from 'solid-js';

/** Quiet window before a change is announced; typing arrives far faster. */
export const ANNOUNCE_DELAY_MS = 600;

/**
 * Text for an `aria-live` region. The hand input changes on every keystroke, so
 * a region fed from it would speak on each one; this collapses a burst of
 * changes into a single announcement of the settled text.
 */
export function createAnnouncedText(
  source: Accessor<string>,
): Accessor<string> {
  const [text, setText] = createSignal(source());
  let timer: ReturnType<typeof setTimeout> | undefined;
  createEffect(() => {
    const next = source();
    if (timer !== undefined) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = undefined;
      setText(next);
    }, ANNOUNCE_DELAY_MS);
  });
  onCleanup(() => {
    if (timer !== undefined) clearTimeout(timer);
  });
  return text;
}
