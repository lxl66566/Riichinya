import { describe, expect, it } from 'vitest';

import { computeRonPayment } from '../../../core/payments';
import { SOUL_RULES } from '../../../core/rules';
import type {
  Direction,
  HandInput,
  ScoreInterpretation,
} from '../../../core/types';
import {
  addEntries,
  createSession,
  type Session,
  updateSessionState,
} from '../../../store/sessions';
import {
  buildMultiRonWrite,
  clearStashedRons,
  multiRonBlockReason,
  multiRonPreview,
  nearestStashedHand,
  stashRon,
  stashedRons,
  stashedRonsFor,
  type StashedRon,
  unstashRon,
  winnersNearestFirst,
} from './multi-ron';

function candidateOf(
  session: Session,
  winnerSeat: Direction,
  overrides: Partial<HandInput> = {},
): StashedRon {
  const honba = overrides.honba ?? 0;
  const riichiSticks = overrides.riichiSticks ?? 0;
  const from = overrides.from ?? 'north';
  return {
    hand: handOf({
      from,
      honba,
      riichiSticks,
      seatWind: winnerSeat,
      ...overrides,
    }),
    interpretation: readingOf(winnerSeat, honba, riichiSticks, from),
    sessionId: session.id,
    winnerSeat,
  };
}

function handOf(overrides: Partial<HandInput> = {}): HandInput {
  return {
    chankan: false,
    chiihou: false,
    closedTiles: [],
    doraIndicators: [],
    doubleRiichi: false,
    from: 'north',
    haitei: false,
    honba: 0,
    houtei: false,
    ippatsu: false,
    kita: 0,
    melds: [],
    riichi: false,
    riichiSticks: 0,
    rinshan: false,
    roundWind: 'east',
    rule: 'yonma',
    rules: SOUL_RULES,
    seatWind: 'south',
    tenhou: false,
    uraIndicators: [],
    winMethod: 'ron',
    winningTile: '4m',
    ...overrides,
  };
}

/** Ron reading of a child hand off `from`, with the honba the session holds. */
function readingOf(
  winnerSeat: Direction,
  honba: number,
  riichiSticks = 0,
  from: Direction = 'north',
): ScoreInterpretation {
  return {
    basicPoints: 2000,
    dora: { aka: 0, dora: 0, kita: 0, total: 0, ura: 0 },
    fu: 30,
    fuEntries: [],
    han: 5,
    isStandardHand: true,
    limit: 'mangan',
    payment: computeRonPayment({
      basicPoints: 2000,
      from,
      honba,
      riichiSticks,
      rule: 'yonma',
      winnerSeat,
    }),
    rawFu: 30,
    waitType: 'ryanmen',
    yaku: [{ han: 1, name: 'tanyao' }],
    yakuHan: 1,
  };
}

function sessionOf(): Session {
  return createSession({
    createdAt: 0,
    name: '一炮多响',
    playerNames: ['甲', '乙', '丙', '丁'],
    rule: 'yonma',
  });
}

describe('winner order', () => {
  it('puts the winner closest to the discarder first', () => {
    // Turn cycle east → south → west → north: after 北 the next seat is 东.
    expect(
      winnersNearestFirst('yonma', 'north', ['west', 'east', 'south']),
    ).toEqual(['east', 'south', 'west']);
    expect(winnersNearestFirst('yonma', 'west', ['south', 'north'])).toEqual([
      'north',
      'south',
    ]);
  });

  it('cycles the three sanma seats', () => {
    expect(winnersNearestFirst('sanma', 'east', ['west', 'south'])).toEqual([
      'south',
      'west',
    ]);
  });
});

describe('stash', () => {
  it('keeps, drops and clears hands per session', () => {
    const session = sessionOf();
    const other = sessionOf();
    const first = candidateOf(session, 'south');
    const second = candidateOf(session, 'west');
    const stranger = candidateOf(other, 'south');

    stashRon(first);
    stashRon(stranger);
    expect(stashedRons()).toEqual([first, stranger]);
    expect(stashedRonsFor(session.id)).toEqual([first]);

    stashRon(second);
    unstashRon(first);
    expect(stashedRonsFor(session.id)).toEqual([second]);

    clearStashedRons(session.id);
    expect(stashedRons()).toEqual([stranger]);
    clearStashedRons(other.id);
    expect(stashedRons()).toEqual([]);
  });
});

describe('batch block reasons', () => {
  it('accepts several ron hands that share the discarder', () => {
    const session = sessionOf();
    const candidates = [
      candidateOf(session, 'south'),
      candidateOf(session, 'west'),
    ];

    expect(multiRonBlockReason(candidates, session, 'zh', [])).toBeUndefined();
  });

  it('rejects a tsumo hand in the batch', () => {
    const session = sessionOf();
    const south = candidateOf(session, 'south');
    const west = candidateOf(session, 'west');
    west.hand.winMethod = 'tsumo';

    expect(multiRonBlockReason([south, west], session, 'zh', [])).toBe(
      '一炮多响仅支持荣和。',
    );
  });

  it('rejects winners off different discarders', () => {
    const session = sessionOf();
    const candidates = [
      candidateOf(session, 'south'),
      candidateOf(session, 'west', { from: 'east' }),
    ];

    expect(multiRonBlockReason(candidates, session, 'zh', [])).toBe(
      '放铳者不同：北 与 东。',
    );
  });

  it('rejects the same winner twice', () => {
    const session = sessionOf();
    const candidates = [
      candidateOf(session, 'south'),
      candidateOf(session, 'south'),
    ];

    expect(multiRonBlockReason(candidates, session, 'zh', [])).toBe(
      '和了者重复：南。',
    );
  });

  it('rejects a stash from another session', () => {
    const session = sessionOf();
    const candidate = candidateOf(session, 'south');
    const stranger = { ...candidateOf(session, 'west'), sessionId: 'other' };

    expect(multiRonBlockReason([candidate, stranger], session, 'zh', [])).toBe(
      '暂存的一家与所选对局不同，请在同一对局下一并记入。',
    );
  });

  it('asks for the missing-stick declarers of the nearest winner', () => {
    const session = sessionOf();
    const candidates = [
      candidateOf(session, 'south', { riichiSticks: 1 }),
      candidateOf(session, 'west'),
    ];

    expect(multiRonBlockReason(candidates, session, 'zh', [])).toContain(
      '立直者',
    );
    expect(
      multiRonBlockReason(candidates, session, 'zh', ['west']),
    ).toBeUndefined();
  });
});

describe('batch write', () => {
  it('pays the nearest winner the pot and honba, the other the plain amount', () => {
    const session = { ...sessionOf(), honba: 1 };
    const candidates = [
      candidateOf(session, 'west', { honba: 1 }),
      candidateOf(session, 'south', { honba: 1 }),
    ];
    // 北 discards; the turn order makes 南 the nearest winner.
    const { entries, patch } = buildMultiRonWrite(candidates, session, []);

    expect(entries).toHaveLength(2);
    const [nearest, side] = entries;
    const south = session.players[1];
    const west = session.players[2];
    const north = session.players[3];
    if (!nearest || !side || !south || !west || !north) {
      throw new Error('missing players or entries');
    }
    expect(nearest.kind).toBe('hand');
    expect(nearest.deltas[south.id]).toBe(8000 + 300);
    expect(nearest.deltas[north.id]).toBe(-8000 - 300);
    expect(nearest.potDelta).toBe(0);
    expect(nearest.createdAt).toBeLessThan(side.createdAt);
    const nearestDetail = nearest.detail;
    if (nearestDetail?.source !== 'calculator') throw new Error('detail');
    expect(nearestDetail.points).toBe(8300);
    expect(nearestDetail.honba).toBe(1);

    // 西 is behind 南: it collects the plain 8000, without the 300 honba.
    expect(side.deltas[west.id]).toBe(8000);
    expect(side.deltas[north.id]).toBe(-8000);
    expect(side.potDelta).toBe(0);
    const sideDetail = side.detail;
    if (sideDetail?.source !== 'calculator') throw new Error('detail');
    expect(sideDetail.points).toBe(8000);
    expect(sideDetail.honba).toBe(0);
    expect(sideDetail.riichiSticks).toBe(0);

    // The discarder is not a winner, so the dealer rotates one seat.
    expect(patch).toEqual({
      dealerPlayerId: session.players[1]?.id,
      honba: 0,
      roundNumber: 2,
    });
  });

  it('renchan when the dealer is among the winners', () => {
    const session = sessionOf();
    const dealerId = session.dealerPlayerId;
    const dealerSeat = 'east' as const;
    const candidates = [
      candidateOf(session, dealerSeat),
      candidateOf(session, 'south'),
    ];
    const { entries, patch } = buildMultiRonWrite(candidates, session, []);

    expect(patch).toEqual({ honba: 1 });
    const nearest = entries[0];
    if (!nearest) throw new Error('missing entry');
    // The dealer sits right behind 北, so the dealer hand claims the pot.
    expect(nearest.deltas[dealerId]).toBe(12000);
  });

  it('splits a triple ron: pot and honba once, plain amounts after', () => {
    const session = { ...sessionOf(), honba: 1 };
    const east = session.players[0];
    const south = session.players[1];
    const west = session.players[2];
    const north = session.players[3];
    if (!east || !south || !west || !north) throw new Error('missing players');
    const candidates = [
      candidateOf(session, 'south', { from: 'east', honba: 1 }),
      candidateOf(session, 'north', { from: 'east', honba: 1 }),
      candidateOf(session, 'west', { from: 'east', honba: 1 }),
    ];
    const { entries, patch } = buildMultiRonWrite(candidates, session, []);

    expect(entries).toHaveLength(3);
    const [nearest, second, last] = entries;
    if (!nearest || !second || !last) throw new Error('missing entries');
    // The write follows the turn order, not the stash order: 南 first, then
    // 西 and 北 with the plain amounts.
    expect(nearest.deltas[south.id]).toBe(8300);
    expect(nearest.deltas[east.id]).toBe(-8300);
    expect(second.deltas[west.id]).toBe(8000);
    expect(second.deltas[east.id]).toBe(-8000);
    expect(last.deltas[north.id]).toBe(8000);
    expect(last.deltas[east.id]).toBe(-8000);
    expect(nearest.createdAt).toBeLessThan(second.createdAt);
    expect(second.createdAt).toBeLessThan(last.createdAt);
    // 甲 discards without winning, so the dealer rotates one seat.
    expect(patch).toEqual({
      dealerPlayerId: south.id,
      honba: 0,
      roundNumber: 2,
    });
  });

  it('writes declarations and lands in the store with one round patch', () => {
    const session = sessionOf();
    const candidates = [
      candidateOf(session, 'south', { riichiSticks: 2 }),
      candidateOf(session, 'west'),
    ];
    const { entries, patch } = buildMultiRonWrite(candidates, session, [
      'east',
      'west',
    ]);

    // Two missing sticks get two declaration entries before the two hands.
    expect(entries.map(entry => entry.kind)).toEqual([
      'riichi',
      'riichi',
      'hand',
      'hand',
    ]);
    const written = addEntries(session, entries);
    const south = session.players[1];
    if (!south) throw new Error('missing player');
    const next = updateSessionState(written, patch ?? {});
    expect(next.dealerPlayerId).toBe(south.id);
    expect(next.roundNumber).toBe(2);
    expect(next.honba).toBe(0);

    const preview = multiRonPreview(candidates, session, ['east', 'west']);
    expect(preview[south.id]).toBe(8000 + 2000);
  });
});

describe('nearest hand lookup', () => {
  it('names the hand that claims the stick pot', () => {
    const session = sessionOf();
    const candidates = [
      candidateOf(session, 'west', { riichiSticks: 1 }),
      candidateOf(session, 'south'),
    ];

    expect(nearestStashedHand(candidates, session)).toBe(candidates[1]?.hand);
  });
});
