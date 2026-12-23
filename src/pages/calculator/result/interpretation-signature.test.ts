import { describe, expect, it } from 'vitest';

import { scoreHand } from '../../../core/scoring';
import type { ScoreInterpretation } from '../../../core/types';
import { sampleHand } from '../input/hand-fixtures';
import {
  dedupeInterpretations,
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

function withAlternateWait(interpretation: ScoreInterpretation) {
  return {
    ...interpretation,
    waitType:
      interpretation.waitType === 'tanki'
        ? ('ryanmen' as const)
        : ('tanki' as const),
  };
}

describe('interpretationSignature', () => {
  it('keeps the signature of the same reading', () => {
    const base = reading();
    expect(interpretationSignature({ ...base })).toBe(
      interpretationSignature(base),
    );
  });

  it('ignores tile grouping/order, wait annotations and raw fu rows', () => {
    const base = reading();
    const regrouped = {
      ...withAlternateWait(base),
      fuEntries: [{ reason: 'base' as const, value: 20 }],
      groups: base.groups?.toReversed(),
      rawFu: base.rawFu + 2,
    };

    expect(interpretationSignature(regrouped)).toBe(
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

  it('changes when limit, dora or payment breakdown change', () => {
    const base = reading();
    const limit = { ...base, limit: 'mangan' as const };
    const dora = {
      ...base,
      dora: {
        ...base.dora,
        aka: base.dora.aka + 1,
        total: base.dora.total + 1,
      },
    };
    const split = {
      ...base,
      payment: {
        ...base.payment,
        fromPlayers: base.payment.fromPlayers + 100,
      },
    };

    expect(interpretationSignature(limit)).not.toBe(
      interpretationSignature(base),
    );
    expect(interpretationSignature(dora)).not.toBe(
      interpretationSignature(base),
    );
    expect(interpretationSignature(split)).not.toBe(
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

describe('dedupeInterpretations', () => {
  it('keeps the first reading when another only regroups the hand', () => {
    const base = reading();
    const regrouped = withAlternateWait(base);
    const distinct = { ...base, fu: base.fu + 10 };

    expect(dedupeInterpretations([base, regrouped, distinct])).toEqual([
      base,
      distinct,
    ]);
    expect(dedupeInterpretations([base, regrouped])[0]).toBe(base);
  });

  it('merges duplicate displayed outcomes but keeps distinct fu/han/yaku', () => {
    // 11223344556677m yields six engine readings, four of which display the
    // same 30符10翻 outcome; the 25符8翻 and 40符9翻 readings stay separate.
    const result = scoreHand(
      sampleHand([
        '1m',
        '1m',
        '2m',
        '2m',
        '3m',
        '3m',
        '4m',
        '4m',
        '5m',
        '5m',
        '6m',
        '6m',
        '7m',
        '7m',
      ]),
    );
    expect(result.interpretations).toHaveLength(6);

    const deduped = dedupeInterpretations(result.interpretations);
    expect(deduped.map(hit => `${String(hit.fu)}/${String(hit.han)}`)).toEqual([
      '25/8',
      '30/10',
      '40/9',
    ]);
    expect(deduped[0]).toBe(result.interpretations[0]);
  });
});
