import { describe, expect, it } from 'vitest';

import { scoreHand } from '../../../core/scoring';
import type { ScoreInterpretation } from '../../../core/types';
import { sampleHand } from '../input/hand-fixtures';
import {
  interpretationChoice,
  interpretationSignature,
} from './interpretation-signature';

function reading(): ScoreInterpretation {
  const scored = scoreHand(
    sampleHand([
      '1m',
      '2m',
      '3m',
      '1p',
      '2p',
      '3p',
      '1s',
      '2s',
      '3s',
      '1z',
      '1z',
      '5s',
      '5s',
      '5s',
    ]),
  ).interpretations[0];
  if (scored === undefined) {
    throw new Error('expected a scored reading');
  }
  return scored;
}

describe('interpretationSignature', () => {
  it('keeps the signature of the same reading', () => {
    const base = reading();
    expect(interpretationSignature({ ...base })).toBe(
      interpretationSignature(base),
    );
  });

  it('changes when points or yaku content change', () => {
    const base = reading();
    const points = {
      ...base,
      payment: {
        ...base.payment,
        totalReceipt: base.payment.totalReceipt + 100,
      },
    };
    const yaku = {
      ...base,
      yaku: base.yaku.map(hit => ({ ...hit, han: hit.han + 1 })),
    };

    expect(interpretationSignature(points)).not.toBe(
      interpretationSignature(base),
    );
    expect(interpretationSignature(yaku)).not.toBe(
      interpretationSignature(base),
    );
  });

  it('distinguishes a reading list with the same length in another order', () => {
    const base = reading();
    const other = {
      ...base,
      fu: base.fu + 10,
    };

    expect(interpretationChoice([base, other])).not.toBe(
      interpretationChoice([other, base]),
    );
  });
});
