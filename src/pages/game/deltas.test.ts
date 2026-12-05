import { describe, expect, it } from 'vitest';

import {
  correctionDelta,
  correctionLabel,
  deltaTone,
  formatPoints,
  parseIntegerInput,
  signedPoints,
  sumDeltas,
} from './deltas';

describe('points formatting', () => {
  it('groups thousands and keeps the sign', () => {
    expect(formatPoints(25000)).toBe('25,000');
    expect(formatPoints(1234567)).toBe('1,234,567');
    expect(formatPoints(-8000)).toBe('-8,000');
    expect(formatPoints(0)).toBe('0');
  });

  it('signs positive deltas and leaves zero bare', () => {
    expect(signedPoints(1234)).toBe('+1,234');
    expect(signedPoints(-5600)).toBe('-5,600');
    expect(signedPoints(0)).toBe('0');
  });

  it('classifies deltas for colouring', () => {
    expect(deltaTone(1)).toBe('positive');
    expect(deltaTone(-1)).toBe('negative');
    expect(deltaTone(0)).toBe('neutral');
  });
});

describe('entry validation helpers', () => {
  it('sums deltas across players', () => {
    expect(sumDeltas({ a: 3900, b: 0, c: -3900 })).toBe(0);
    expect(sumDeltas({ a: 1000 })).toBe(1000);
  });

  it('derives the adjustment delta and label from a corrected total', () => {
    expect(correctionDelta(25000, 31000)).toBe(6000);
    expect(correctionDelta(25000, 25000)).toBe(0);
    expect(correctionLabel('甲')).toBe('修正 · 甲');
  });
});

describe('integer input parsing', () => {
  it('accepts signed whole numbers with surrounding spaces', () => {
    expect(parseIntegerInput(' 12000 ')).toBe(12000);
    expect(parseIntegerInput('+300')).toBe(300);
    expect(parseIntegerInput('-300')).toBe(-300);
    expect(parseIntegerInput('0')).toBe(0);
  });

  it('rejects empty, decimal and exponent input', () => {
    expect(parseIntegerInput('')).toBeUndefined();
    expect(parseIntegerInput('+')).toBeUndefined();
    expect(parseIntegerInput('1.5')).toBeUndefined();
    expect(parseIntegerInput('1e3')).toBeUndefined();
    expect(parseIntegerInput('abc')).toBeUndefined();
  });
});
