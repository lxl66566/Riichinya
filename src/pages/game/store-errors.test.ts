import { describe, expect, it } from 'vitest';

import {
  addEntry,
  createSession,
  deleteEntry,
  SessionError,
  type SessionEntry,
} from '../../store/sessions';
import { describeStoreError } from './store-errors';

const CREATED_AT = 1_700_000_000_000;

function yonmaSession() {
  return createSession({
    createdAt: CREATED_AT,
    name: '测试对局',
    playerNames: ['甲', '乙', '丙', '丁'],
    rule: 'yonma',
  });
}

describe('store error copy', () => {
  it('keeps the text of errors the store did not type', () => {
    expect(describeStoreError(new Error('boom'))).toBe('boom');
    expect(describeStoreError('boom')).toBe('boom');
  });

  it('explains a rejected delete of a riichi that a hand already took', () => {
    const session = yonmaSession();
    const stick = 1000;
    const declared = addEntry(session, {
      createdAt: CREATED_AT + 1,
      deltas: { [session.players[0]?.id ?? '']: -stick },
      id: 'entry-stick',
      kind: 'riichi',
      label: '立直 · 甲',
      potDelta: stick,
    });
    const ron: SessionEntry = {
      createdAt: CREATED_AT + 2,
      deltas: {
        [session.players[0]?.id ?? '']: 0,
        [session.players[1]?.id ?? '']: stick + 900,
        [session.players[2]?.id ?? '']: -900,
        [session.players[3]?.id ?? '']: 0,
      },
      id: 'entry-ron',
      kind: 'hand',
      label: '東1局 荣和',
      potDelta: -stick,
    };
    const won = addEntry(declared, ron);

    let caught: unknown;
    try {
      deleteEntry(won, 'entry-stick');
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(SessionError);
    expect(describeStoreError(caught)).toBe(
      '供托不足：这条记录要取走 1,000 点，但当时供托只有 0 点；请先删除取走供托的和了记录。',
    );
  });

  it('names the sum of an unbalanced entry', () => {
    const error = new SessionError([
      { code: 'nonZeroSum', entryId: 'entry-x', sum: -1200 },
    ]);

    expect(describeStoreError(error)).toBe('点数合计必须为 0，当前为 -1,200。');
  });

  it('maps every other failure code to Chinese text', () => {
    const texts = [
      new SessionError([{ code: 'entryNotFound', entryId: 'e' }]),
      new SessionError([{ code: 'playerCount', count: 1 }]),
      new SessionError([{ code: 'playerNotFound', playerId: 'p' }]),
      new SessionError([{ code: 'sessionNotFound', sessionId: 's' }]),
      new SessionError([{ code: 'uncoveredPlayers', entryId: 'e' }]),
      new SessionError([
        { code: 'unknownPlayers', entryId: 'e', playerIds: [] },
      ]),
    ].map(error => describeStoreError(error));

    for (const text of texts) {
      expect(text).toMatch(/[\u4e00-\u9fa5]/);
    }
    expect(texts).toContain('对局需要 2–4 名玩家，当前为 1 名。');
  });
});
