import { describe, expect, it } from 'vitest';

import { discarderSeats, kamichaOf, seatRelation } from './seats';

describe('seat relations', () => {
  it('labels the previous seat as kamicha in both rules', () => {
    expect(kamichaOf('east', 'yonma')).toBe('north');
    expect(kamichaOf('east', 'sanma')).toBe('west');
    expect(seatRelation('east', 'north', 'yonma')).toBe('kamicha');
    expect(seatRelation('east', 'west', 'sanma')).toBe('kamicha');
    expect(seatRelation('east', 'south', 'sanma')).toBe('shimocha');
  });

  it('offers the two sanma discarders without the winner seat', () => {
    expect(discarderSeats('east', 'sanma')).toEqual(['south', 'west']);
    expect(discarderSeats('east', 'yonma')).toEqual(['south', 'west', 'north']);
  });
});
