import { describe, expect, it } from 'vitest';

import { createSession, MAX_HONBA, type Session } from '../../store/sessions';
import {
  advanceRoundForHand,
  advanceRoundForWinners,
  drawRoundPatch,
  nextRoundState,
  roundLabelText,
} from './round-state';

const CREATED_AT = 1_700_000_000_000;

function sessionOf(rule: 'sanma' | 'yonma' = 'yonma'): Session {
  return createSession({
    createdAt: CREATED_AT,
    name: '局况测试',
    playerNames:
      rule === 'sanma' ? ['甲', '乙', '丙'] : ['甲', '乙', '丙', '丁'],
    rule,
  });
}

describe('round state progression', () => {
  it('labels the opening hand', () => {
    expect(roundLabelText(sessionOf())).toBe('東1局');
  });

  it('keeps the dealer and adds a honba on renchan', () => {
    const session = sessionOf();

    expect(nextRoundState(session, 'renchan')).toEqual({ honba: 1 });
  });

  it('stops renchan honba at the dialog limit', () => {
    const capped = { ...sessionOf(), honba: MAX_HONBA };
    expect(nextRoundState(capped, 'renchan')).toEqual({ honba: MAX_HONBA });

    const oversized = { ...sessionOf(), honba: MAX_HONBA + 10 };
    expect(nextRoundState(oversized, 'renchan')).toEqual({ honba: MAX_HONBA });
  });

  it('rotates the dealer to the next seat and clears honba', () => {
    const session = { ...sessionOf(), honba: 2 };
    const next = nextRoundState(session, 'rotate');

    expect(next.dealerPlayerId).toBe(session.players[1]?.id);
    expect(next.roundNumber).toBe(2);
    expect(next.honba).toBe(0);
  });

  it('wraps to the next wind after the fourth dealer hand', () => {
    const session = { ...sessionOf(), roundNumber: 4 };
    const next = nextRoundState(session, 'rotate');

    expect(next.roundWind).toBe('south');
    expect(next.roundNumber).toBe(1);
    expect(next.dealerPlayerId).toBe(session.players[1]?.id);
  });

  it('uses the sanma seat count for the wind wrap', () => {
    const session = { ...sessionOf('sanma'), roundNumber: 3 };
    const next = nextRoundState(session, 'rotate');

    expect(next.roundWind).toBe('south');
    expect(next.roundNumber).toBe(1);
  });

  it('reaches north after west 4 in yonma', () => {
    const session = {
      ...sessionOf(),
      roundNumber: 4,
      roundWind: 'west' as const,
    };
    const next = nextRoundState(session, 'rotate');

    expect(next.roundWind).toBe('north');
    expect(next.roundNumber).toBe(1);
    expect(next.dealerPlayerId).toBe(session.players[1]?.id);
  });

  it('wraps the full ladder back to east after its last hand', () => {
    const yonma = {
      ...sessionOf(),
      roundNumber: 4,
      roundWind: 'north' as const,
    };
    const yonmaNext = nextRoundState(yonma, 'rotate');
    expect(yonmaNext.roundWind).toBe('east');
    expect(yonmaNext.roundNumber).toBe(1);
    expect(yonmaNext.dealerPlayerId).toBe(yonma.players[1]?.id);

    const sanma = {
      ...sessionOf('sanma'),
      roundNumber: 3,
      roundWind: 'west' as const,
    };
    const sanmaNext = nextRoundState(sanma, 'rotate');
    expect(sanmaNext.roundWind).toBe('east');
    expect(sanmaNext.roundNumber).toBe(1);
  });

  it('keeps the wind when an east-only cycle wraps', () => {
    const session = {
      ...sessionOf('sanma'),
      roundNumber: 3,
      windCycle: 'east' as const,
    };
    const next = nextRoundState(session, 'rotate');

    expect(next.roundWind).toBeUndefined();
    expect(next.roundNumber).toBe(1);
    expect(next.dealerPlayerId).toBe(session.players[1]?.id);
  });

  it('flows through an east-south cycle and wraps back to east', () => {
    const session = { ...sessionOf(), windCycle: 'east-south' as const };

    const intoSouth = nextRoundState({ ...session, roundNumber: 4 }, 'rotate');
    expect(intoSouth.roundWind).toBe('south');
    expect(intoSouth.roundNumber).toBe(1);

    const wrapped = nextRoundState(
      { ...session, roundNumber: 4, roundWind: 'south' as const },
      'rotate',
    );
    expect(wrapped.roundWind).toBe('east');
    expect(wrapped.roundNumber).toBe(1);
  });

  it('advances a new hand by its winner role and ignores missing winners', () => {
    const session = sessionOf();
    const dealerId = session.dealerPlayerId;
    const childId = session.players[1]?.id;

    expect(advanceRoundForHand(session, dealerId)).toEqual({ honba: 1 });
    expect(
      advanceRoundForHand({ ...session, honba: MAX_HONBA }, dealerId),
    ).toEqual({ honba: MAX_HONBA });
    expect(advanceRoundForHand(session, childId)).toEqual({
      dealerPlayerId: childId,
      honba: 0,
      roundNumber: 2,
    });
    expect(advanceRoundForHand(session, undefined)).toBeUndefined();
  });

  it('renchan when any of the winners is the dealer', () => {
    const session = { ...sessionOf(), honba: 2 };
    const dealerId = session.dealerPlayerId;
    const childId = session.players[1]?.id;
    if (childId === undefined) throw new Error('missing player');

    expect(advanceRoundForWinners(session, [childId, dealerId])).toEqual({
      honba: 3,
    });
  });

  it('renchans with one carried honba when the dealer is tenpai', () => {
    const session = { ...sessionOf(), honba: 2 };

    expect(drawRoundPatch(session, true)).toEqual({ honba: 3 });
  });

  it('rotates with one carried honba when the dealer is noten', () => {
    const session = { ...sessionOf(), honba: 2 };
    const next = drawRoundPatch(session, false);

    expect(next.dealerPlayerId).toBe(session.players[1]?.id);
    expect(next.roundNumber).toBe(2);
    expect(next.honba).toBe(3);
  });

  it('caps the carried honba at the dialog limit', () => {
    const capped = { ...sessionOf(), honba: MAX_HONBA };

    expect(drawRoundPatch(capped, true)).toEqual({ honba: MAX_HONBA });
    expect(drawRoundPatch(capped, false).honba).toBe(MAX_HONBA);
  });

  it('wraps into east 1 while still carrying the honba', () => {
    const session = {
      ...sessionOf(),
      honba: 1,
      roundNumber: 4,
      roundWind: 'north' as const,
    };
    const next = drawRoundPatch(session, false);

    expect(next.roundNumber).toBe(1);
    expect(next.roundWind).toBe('east');
    expect(next.honba).toBe(2);
    expect(next.dealerPlayerId).toBe(session.players[1]?.id);
  });

  it('rotates once when none of the winners is the dealer', () => {
    const session = sessionOf();
    const [, child, , last] = session.players;
    const nextDealer = session.players[1];
    if (!child || !last || !nextDealer) throw new Error('missing players');

    expect(advanceRoundForWinners(session, [child.id, last.id])).toEqual({
      dealerPlayerId: nextDealer.id,
      honba: 0,
      roundNumber: 2,
    });
  });

  it('ignores an empty winner list', () => {
    expect(advanceRoundForWinners(sessionOf(), [])).toBeUndefined();
  });
});
