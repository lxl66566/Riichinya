import { createRoot, createSignal } from 'solid-js';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ANNOUNCE_DELAY_MS, createAnnouncedText } from './live-text';

afterEach(() => {
  vi.useRealTimers();
});

describe('createAnnouncedText', () => {
  it('announces only the settled value of a burst', () => {
    vi.useFakeTimers();
    const [source, setSource] = createSignal('first');
    const announced = createRoot(() => createAnnouncedText(source));
    expect(announced()).toBe('first');

    setSource('second');
    setSource('third');
    expect(announced()).toBe('first');

    vi.advanceTimersByTime(ANNOUNCE_DELAY_MS);
    expect(announced()).toBe('third');
  });

  it('waits for the quiet window instead of the first change', () => {
    vi.useFakeTimers();
    const [source, setSource] = createSignal('a');
    const announced = createRoot(() => createAnnouncedText(source));

    setSource('b');
    vi.advanceTimersByTime(ANNOUNCE_DELAY_MS - 100);
    expect(announced()).toBe('a');

    setSource('c');
    vi.advanceTimersByTime(ANNOUNCE_DELAY_MS - 100);
    expect(announced()).toBe('a');

    vi.advanceTimersByTime(100);
    expect(announced()).toBe('c');
  });

  it('does not announce a pending change after cleanup', () => {
    vi.useFakeTimers();
    const [source, setSource] = createSignal('a');
    const { announced, dispose: cleanup } = createRoot(dispose => ({
      announced: createAnnouncedText(source),
      dispose,
    }));

    setSource('b');
    cleanup();
    vi.advanceTimersByTime(ANNOUNCE_DELAY_MS);
    expect(announced()).toBe('a');
  });
});
