import { describe, expect, it } from 'vitest';

import { createSession, type SessionEntry } from '../../store/sessions';
import {
  correctionDelta,
  deltaTone,
  entryDeltaSummary,
  formatPoints,
  normalizeIntegerText,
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

  it('derives the adjustment delta from a corrected total', () => {
    expect(correctionDelta(25000, 31000)).toBe(6000);
    expect(correctionDelta(25000, 25000)).toBe(0);
  });

  it('summarizes the deltas of an entry for the delete confirmation', () => {
    const session = createSession({
      name: '测试对局',
      playerNames: ['甲', '乙', '丙', '丁'],
      rule: 'yonma',
    });
    const entry: SessionEntry = {
      createdAt: 1,
      deltas: { [session.players[0]?.id ?? '']: -1000 },
      id: 'entry-stick',
      kind: 'riichi',
      label: '立直 · 甲',
      potDelta: 1000,
    };

    expect(entryDeltaSummary(session, entry, 'zh')).toBe(
      '甲 -1,000 · 乙 0 · 丙 0 · 丁 0 · 供托 +1,000',
    );
    expect(entryDeltaSummary(session, entry, 'ja')).toBe(
      '甲 -1,000 · 乙 0 · 丙 0 · 丁 0 · 供託 +1,000',
    );
  });
});

describe('integer input parsing', () => {
  it('accepts signed whole numbers with surrounding spaces', () => {
    expect(parseIntegerInput(' 12000 ')).toBe(12000);
    expect(parseIntegerInput('+300')).toBe(300);
    expect(parseIntegerInput('-300')).toBe(-300);
    expect(parseIntegerInput('0')).toBe(0);
  });

  it('accepts the minus signs of mobile keyboards', () => {
    expect(parseIntegerInput('−1200')).toBe(-1200);
    expect(parseIntegerInput('－300')).toBe(-300);
    expect(parseIntegerInput('—300')).toBe(-300);
    expect(normalizeIntegerText(' －300 ')).toBe('-300');
    expect(normalizeIntegerText('300')).toBe('300');
  });

  it('rejects empty, decimal and exponent input', () => {
    expect(parseIntegerInput('')).toBeUndefined();
    expect(parseIntegerInput('+')).toBeUndefined();
    expect(parseIntegerInput('1.5')).toBeUndefined();
    expect(parseIntegerInput('1e3')).toBeUndefined();
    expect(parseIntegerInput('abc')).toBeUndefined();
  });
});
