import { describe, expect, it } from 'vitest';

import { parseStepperText, stepValue } from './number-stepper';

describe('stepper value', () => {
  it('moves by the step inside the range', () => {
    expect(stepValue(3, 1, 0, 99)).toBe(4);
    expect(stepValue(3, -1, 0, 99)).toBe(2);
    expect(stepValue(3, 5, 0, 99)).toBe(8);
  });

  it('clamps a press at either bound', () => {
    expect(stepValue(0, -1, 0, 99)).toBe(0);
    expect(stepValue(99, 1, 0, 99)).toBe(99);
  });

  it('walks an oversized value down from where it is instead of jumping to max', () => {
    expect(stepValue(120, -1, 0, 99)).toBe(119);
    expect(stepValue(100, -1, 0, 99)).toBe(99);
    expect(stepValue(120, 1, 0, 99)).toBe(120);
  });
});

describe('stepper direct entry', () => {
  it('parses integers inside the range', () => {
    expect(parseStepperText('3', 0, 99)).toBe(3);
    expect(parseStepperText(' 12 ', 0, 99)).toBe(12);
    expect(parseStepperText('+4', 0, 99)).toBe(4);
  });

  it('clamps typed values to the bounds', () => {
    expect(parseStepperText('120', 0, 99)).toBe(99);
    expect(parseStepperText('-5', 0, 99)).toBe(0);
  });

  it('rejects empty, fractional and non-numeric input', () => {
    expect(parseStepperText('', 0, 99)).toBeUndefined();
    expect(parseStepperText('1.5', 0, 99)).toBeUndefined();
    expect(parseStepperText('abc', 0, 99)).toBeUndefined();
  });
});
