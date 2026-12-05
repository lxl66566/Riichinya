import { describe, expect, it } from 'vitest';

import { DEFAULT_ROUTE, ROUTES, routeFromHash, routeHash } from './router';

describe('routeFromHash', () => {
  it('resolves the hash of every route', () => {
    for (const item of ROUTES) {
      expect(routeFromHash(routeHash(item.id))).toBe(item.id);
    }
  });

  it('keeps the first segment of a deeper hash', () => {
    expect(routeFromHash('#/game/session-id')).toBe('game');
  });

  it('falls back to the default route for unknown hashes', () => {
    for (const hash of ['', '#', '#/', '#/unknown', '#/Calculator']) {
      expect(routeFromHash(hash)).toBe(DEFAULT_ROUTE);
    }
  });
});

describe('routeHash', () => {
  it('round-trips every route', () => {
    for (const item of ROUTES) {
      expect(routeFromHash(routeHash(item.id))).toBe(item.id);
      expect(routeHash(item.id)).toBe(`#/${item.id}`);
    }
  });
});
