import { describe, expect, it } from 'vitest';

import { generateRandomHand } from './random-hand';
import { scoreHand } from './scoring';
import { isTileAllowedIn, normalizeTile, tileCounts } from './tiles';
import type { Tile } from './types';

describe('generateRandomHand', () => {
  it('reproduces the same hand for one seed', () => {
    const first = generateRandomHand(1234);
    const second = generateRandomHand(1234);
    expect(second).toEqual(first);
  });

  it('generates scorable, physically legal hands for both rules', () => {
    const seenRules = new Set<string>();
    for (let seed = 1; seed <= 120; seed += 1) {
      const hand = generateRandomHand(seed);
      seenRules.add(hand.rule);
      const { input } = hand;
      expect(input.closedTiles).toHaveLength(13);
      expect(input.winningTileSet).toBe(true);
      const tiles: Tile[] = [
        ...input.closedTiles,
        input.winningTile,
        ...input.doraIndicators,
        ...input.uraIndicators,
        ...Array.from<Tile>({ length: input.kita }).fill('4z'),
      ];
      for (const tile of tiles) {
        expect(isTileAllowedIn(hand.rule, tile)).toBe(true);
      }
      for (const count of tileCounts(tiles).values()) {
        expect(count).toBeLessThanOrEqual(4);
      }
      const result = scoreHand(input);
      expect(result.valid).toBe(true);
      expect(result.best).toBeDefined();
      expect(hand.expected.han).toBe(result.best?.han);
      expect(hand.expected.fu).toBe(result.best?.fu);
      expect(hand.notation).not.toBe('');
    }
    expect(seenRules).toEqual(new Set(['sanma', 'yonma']));
  });

  it('honours a forced rule', () => {
    for (let seed = 1; seed <= 20; seed += 1) {
      expect(generateRandomHand(seed, { rule: 'sanma' }).rule).toBe('sanma');
      expect(generateRandomHand(seed, { rule: 'yonma' }).rule).toBe('yonma');
    }
  });

  it('never generates a chankan hand holding its winning tile', () => {
    let chankanSeen = 0;
    for (let seed = 1; seed <= 1000; seed += 1) {
      const { input } = generateRandomHand(seed);
      if (!input.chankan) {
        continue;
      }
      chankanSeen += 1;
      const target = normalizeTile(input.winningTile);
      const held = tileCounts([
        ...input.closedTiles,
        ...input.melds.flatMap(meld => meld.tiles),
      ]).get(target);
      expect(held).toBeUndefined();
    }
    expect(chankanSeen).toBeGreaterThan(0);
  });

  it('keeps red five copies normalised against the tile budget', () => {
    const redSeen = new Set<string>();
    for (let seed = 1; seed <= 200; seed += 1) {
      const { input } = generateRandomHand(seed);
      const tiles = [...input.closedTiles, input.winningTile];
      for (const tile of tiles.filter(t => t.startsWith('0'))) {
        expect(['0p', '0s', '0m']).toContain(tile);
        redSeen.add(tile);
      }
      // A red five and its plain copy share the four-copy budget.
      const counts = new Map<string, number>();
      for (const tile of tiles) {
        const key = normalizeTile(tile);
        counts.set(key, (counts.get(key) ?? 0) + 1);
      }
      for (const count of counts.values()) {
        expect(count).toBeLessThanOrEqual(4);
      }
    }
    expect(redSeen.size).toBeGreaterThan(0);
  });
});
