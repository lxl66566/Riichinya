import { describe, expect, it } from 'vitest';

import { createSession, type Session } from '../../store/sessions';
import { nextRoundState, roundLabelText } from './round-state';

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
});
