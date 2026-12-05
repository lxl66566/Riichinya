import { describe, expect, it } from 'vitest';

import {
  countDora,
  countRedFives,
  formatTiles,
  isRedFive,
  isTile,
  isTileAllowedIn,
  nextDoraTile,
  normalizeTile,
  parseTiles,
  sortTiles,
  tileCounts,
} from './tiles';

describe('notation', () => {
  it('parses and formats MPSZ notation', () => {
    expect(parseTiles('123m456p789s11z')).toEqual([
      '1m',
      '2m',
      '3m',
      '4p',
      '5p',
      '6p',
      '7s',
      '8s',
      '9s',
      '1z',
      '1z',
    ]);
    expect(formatTiles(parseTiles('11z789s456p123m'))).toBe('123m456p789s11z');
  });

  it('keeps red fives distinct from plain fives', () => {
    expect(parseTiles('0m5m')).toEqual(['0m', '5m']);
    expect(formatTiles(['5m', '0m'])).toBe('05m');
    expect(normalizeTile('0p')).toBe('5p');
    expect(normalizeTile('5p')).toBe('5p');
    expect(isRedFive('0s')).toBe(true);
    expect(isRedFive('5s')).toBe(false);
  });

  it('rejects malformed notation', () => {
    for (const notation of ['m', '123', '8z', '0z', '1', '1m2']) {
      expect(() => parseTiles(notation)).toThrow(/Invalid tile notation/);
    }
  });

  it('guards tile strings at runtime', () => {
    expect(isTile('0m')).toBe(true);
    expect(isTile('9z')).toBe(false);
    expect(isTile('8z')).toBe(false);
    expect(isTile('10m')).toBe(false);
    expect(isTile('')).toBe(false);
  });
});

describe('sorting and counting', () => {
  it('sorts by suit then rank, red five before the plain five', () => {
    expect(sortTiles(['9m', '1z', '0m', '5m', '1m', '9s'])).toEqual([
      '1m',
      '0m',
      '5m',
      '9m',
      '9s',
      '1z',
    ]);
  });

  it('counts a red five as its plain five', () => {
    const counts = tileCounts(['0p', '5p', '5p', '1z']);
    expect(counts.get('5p')).toBe(3);
    expect(counts.get('1z')).toBe(1);
    expect(counts.get('0p')).toBeUndefined();
  });
});

describe('dora', () => {
  it('wraps ranks and cycles winds', () => {
    expect(nextDoraTile('9m', 'yonma')).toBe('1m');
    expect(nextDoraTile('4m', 'yonma')).toBe('5m');
    expect(nextDoraTile('0p', 'yonma')).toBe('6p');
    expect(nextDoraTile('1z', 'yonma')).toBe('2z');
    expect(nextDoraTile('4z', 'yonma')).toBe('1z');
    expect(nextDoraTile('7z', 'yonma')).toBe('5z');
  });

  it('wraps 1m and 9m onto each other in sanma', () => {
    expect(nextDoraTile('1m', 'sanma')).toBe('9m');
    expect(nextDoraTile('9m', 'sanma')).toBe('1m');
    expect(nextDoraTile('9p', 'sanma')).toBe('1p');
  });

  it('counts dora by indicator, red fives included', () => {
    expect(countDora(['4p'], ['0p', '5p', '6p'], 'yonma')).toBe(2);
    expect(countDora(['1m', '9m'], ['2m', '1m'], 'yonma')).toBe(2);
    expect(countDora(['1m'], ['9m', '9m', '9m'], 'sanma')).toBe(3);
    expect(countDora(['1m'], ['9m', '9m'], 'yonma')).toBe(0);
  });
});

describe('rule kinds', () => {
  it('rejects 2m-8m in sanma only', () => {
    expect(isTileAllowedIn('sanma', '1m')).toBe(true);
    expect(isTileAllowedIn('sanma', '9m')).toBe(true);
    expect(isTileAllowedIn('sanma', '0m')).toBe(false);
    for (const tile of ['2m', '5m', '8m'] as const) {
      expect(isTileAllowedIn('sanma', tile)).toBe(false);
    }
    expect(isTileAllowedIn('sanma', '5p')).toBe(true);
    expect(isTileAllowedIn('yonma', '5m')).toBe(true);
  });

  it('counts red fives the rule kind actually stocks', () => {
    expect(countRedFives(['0m', '0p', '0s'], 'yonma')).toBe(3);
    expect(countRedFives(['0m', '0p', '0s'], 'sanma')).toBe(2);
  });
});
