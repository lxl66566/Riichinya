import { describe, expect, it } from 'vitest';

import spriteSource from '../../assets/tile-sprite.svg?raw';
import { TILE_IMAGES } from './tile-images';

describe('tile images', () => {
  it('points every tile at its own view in the shared sprite sheet', () => {
    const views = new Set(
      [...spriteSource.matchAll(/<view id="([^"]+)"/g)].map(
        match => match[1] ?? '',
      ),
    );
    const urls = Object.values(TILE_IMAGES);
    const base = urls[0]?.split('#')[0];
    expect(base).toBeTruthy();
    expect(base).toContain('tile-sprite.svg');
    expect(urls.every(url => url.startsWith(`${base ?? ''}#`))).toBe(true);
    for (const [tile, url] of Object.entries(TILE_IMAGES)) {
      expect(url).toBe(`${base ?? ''}#tile-${tile}`);
      expect(views.has(`tile-${tile}`)).toBe(true);
    }
    expect(views.size).toBe(Object.keys(TILE_IMAGES).length);
  });
});
