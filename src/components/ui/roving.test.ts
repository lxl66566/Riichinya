import { describe, expect, it } from 'vitest';

import { rovingIndex } from './roving';

describe('rovingIndex', () => {
  it('wraps arrows through the available indexes', () => {
    expect(rovingIndex([0, 2, 3], 0, 'ArrowRight')).toBe(2);
    expect(rovingIndex([0, 2, 3], 3, 'ArrowDown')).toBe(0);
    expect(rovingIndex([0, 2, 3], 0, 'ArrowLeft')).toBe(3);
    expect(rovingIndex([0, 2, 3], 2, 'ArrowUp')).toBe(0);
  });

  it('jumps to the ends with Home and End', () => {
    expect(rovingIndex([1, 4], 4, 'Home')).toBe(1);
    expect(rovingIndex([1, 4], 1, 'End')).toBe(4);
  });

  it('falls back to an end when the current item is unavailable', () => {
    expect(rovingIndex([1, 4], 0, 'ArrowRight')).toBe(1);
    expect(rovingIndex([1, 4], 0, 'ArrowLeft')).toBe(4);
  });

  it('ignores unrelated keys and empty groups', () => {
    expect(rovingIndex([0, 1], 0, 'Enter')).toBeUndefined();
    expect(rovingIndex([], 0, 'ArrowRight')).toBeUndefined();
    expect(rovingIndex([0, 1], 0, 'Home')).toBe(0);
  });
});
