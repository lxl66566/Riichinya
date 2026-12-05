import { createRoot, createSignal } from 'solid-js';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { createAnnouncedText } from './live-text';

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

    vi.advanceTimersByTime(500);
    expect(announced()).toBe('third');
  });
});
