import { describe, expect, it } from 'vitest';

import { addEntry, createSession, type Session } from '../../../store/sessions';
import { sessionSituationPatch } from './session-defaults';

function sessionOf(overrides: Partial<Session> = {}): Session {
  return {
    ...createSession({
      createdAt: 0,
      name: '测试对局',
      playerNames: ['甲', '乙', '丙', '丁'],
      rule: 'yonma',
    }),
    ...overrides,
  };
}

describe('session situation defaults', () => {
  it('maps round wind and honba from the session state', () => {
    const session = sessionOf({ honba: 3, roundWind: 'south' });

    expect(sessionSituationPatch(session)).toEqual({
      honba: 3,
      riichiSticks: 0,
      roundWind: 'south',
    });
  });

  it('converts the pot into whole riichi sticks', () => {
    const base = sessionOf();
    const declared = addEntry(base, {
      createdAt: 0,
      deltas: { [base.players[0]?.id ?? '']: -2000 },
      id: 'riichi-1',
      kind: 'riichi',
      label: '立直',
      potDelta: 2000,
    });

    expect(sessionSituationPatch(declared).riichiSticks).toBe(2);

    const oddPot = addEntry(base, {
      createdAt: 0,
      deltas: {},
      id: 'odd-pot',
      kind: 'adjust',
      label: '供托',
      potDelta: 1500,
    });
    expect(sessionSituationPatch(oddPot).riichiSticks).toBe(1);
  });
});
