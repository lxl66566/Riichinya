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
    expect(describeStoreError(new Error('boom'), 'zh')).toBe('boom');
    expect(describeStoreError('boom', 'zh')).toBe('boom');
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
    expect(describeStoreError(caught, 'zh')).toBe(
      '供托不足：这条记录要取走 1,000 点，但当时供托只有 0 点；请先删除取走供托的和了记录。',
    );
    expect(describeStoreError(caught, 'ja')).toBe(
      '供託不足：この記録は 1,000 点を引き取りますが、当時の供託は 0 点です。先に供託を引き取った和了記録を削除してください。',
    );
  });

  it('names the sum of an unbalanced entry', () => {
    const error = new SessionError([
      { code: 'nonZeroSum', entryId: 'entry-x', sum: -1200 },
    ]);

    expect(describeStoreError(error, 'zh')).toBe(
      '点数合计必须为 0，当前为 -1,200。',
    );
  });

  it('maps every other failure code to Chinese text', () => {
    const texts = [
      new SessionError([{ code: 'duplicateEntryId', entryId: 'e' }]),
      new SessionError([{ code: 'duplicateSessionId', sessionId: 's' }]),
      new SessionError([
        { code: 'drawPotNonZero', entryId: 'e', potDelta: 1000 },
      ]),
      new SessionError([{ code: 'entryNotFound', entryId: 'e' }]),
      new SessionError([
        { code: 'invalidSession', issues: ['session s has 5 players'] },
      ]),
      new SessionError([{ code: 'playerCount', count: 1 }]),
      new SessionError([{ code: 'playerCount', count: 3, expected: 4 }]),
      new SessionError([{ code: 'playerNameDuplicate', name: '甲' }]),
      new SessionError([{ code: 'playerNotFound', playerId: 'p' }]),
      new SessionError([
        { amount: 500, code: 'potLeftover', entryId: 'e', pot: 1000 },
      ]),
      new SessionError([{ code: 'riichiEntryInvalid', entryId: 'e' }]),
      new SessionError([{ code: 'ruleSeats', count: 4, expected: 3 }]),
      new SessionError([{ code: 'sessionNotFound', sessionId: 's' }]),
      new SessionError([{ code: 'umaCount', count: 3, expected: 4 }]),
      new SessionError([{ code: 'uncoveredPlayers', entryId: 'e' }]),
      new SessionError([
        { code: 'unknownPlayers', entryId: 'e', playerIds: [] },
      ]),
    ].map(error => describeStoreError(error, 'zh'));

    for (const text of texts) {
      expect(text).toMatch(/[\u4e00-\u9fa5]/);
    }
    expect(texts).toContain('对局需要 2–4 名玩家，当前为 1 名。');
    expect(texts).toContain(
      '该对局有 4 名玩家，切换规则需要 3 名；请先删除全部记录再切换。',
    );
    expect(texts).toContain('该对局需要 4 名玩家，当前为 3 名。');
    expect(texts).toContain('玩家名称不能重复');
    expect(texts).toContain(
      '和了必须取走全部供托：记入后仍剩 500 点（记入前 1,000 点）。',
    );
  });

  it('maps every failure code to Japanese text', () => {
    const texts = [
      new SessionError([{ code: 'duplicateEntryId', entryId: 'e' }]),
      new SessionError([{ code: 'duplicateSessionId', sessionId: 's' }]),
      new SessionError([
        { code: 'drawPotNonZero', entryId: 'e', potDelta: 1000 },
      ]),
      new SessionError([{ code: 'entryNotFound', entryId: 'e' }]),
      new SessionError([
        { code: 'invalidSession', issues: ['session s has 5 players'] },
      ]),
      new SessionError([{ code: 'playerCount', count: 1 }]),
      new SessionError([{ code: 'playerCount', count: 3, expected: 4 }]),
      new SessionError([{ code: 'playerNameDuplicate', name: '甲' }]),
      new SessionError([{ code: 'playerNotFound', playerId: 'p' }]),
      new SessionError([
        { amount: 500, code: 'potLeftover', entryId: 'e', pot: 1000 },
      ]),
      new SessionError([{ code: 'riichiEntryInvalid', entryId: 'e' }]),
      new SessionError([{ code: 'ruleSeats', count: 4, expected: 3 }]),
      new SessionError([{ code: 'sessionNotFound', sessionId: 's' }]),
      new SessionError([{ code: 'umaCount', count: 3, expected: 4 }]),
      new SessionError([{ code: 'uncoveredPlayers', entryId: 'e' }]),
      new SessionError([
        { code: 'unknownPlayers', entryId: 'e', playerIds: [] },
      ]),
    ].map(error => describeStoreError(error, 'ja'));

    for (const text of texts) {
      expect(text).toMatch(/[\u3040-\u309f\u30a0-\u30ff]/);
    }
    expect(texts).toContain(
      '対局には 2～4 名のプレイヤーが必要です。現在は 1 名です。',
    );
  });
});
