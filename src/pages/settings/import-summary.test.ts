import { describe, expect, it } from 'vitest';

import { exportAll } from '../../store/data-transfer';
import {
  addEntry,
  createSession,
  type Session,
  type SessionEntry,
} from '../../store/sessions';
import { defaultSettings } from '../../store/settings';
import { summarizeImport, summarizeSessions } from './import-summary';

const CREATED_AT = 1_700_000_000_000;

function sessionWithEntry(): Session {
  const session = createSession({
    createdAt: CREATED_AT,
    name: '示例对局',
    playerNames: ['甲', '乙', '丙', '丁'],
    rule: 'yonma',
  });
  const deltas: Record<string, number> = {};
  for (const player of session.players) {
    deltas[player.id] = player === session.players[0] ? 12000 : -4000;
  }
  const entry: SessionEntry = {
    createdAt: CREATED_AT + 1,
    deltas,
    id: 'entry-1',
    kind: 'hand',
    label: '立直自摸',
    potDelta: 0,
  };
  return addEntry(session, entry);
}

describe('summarizeSessions', () => {
  it('counts sessions and their entries', () => {
    const empty = createSession({
      createdAt: CREATED_AT,
      name: '空对局',
      playerNames: ['甲', '乙', '丙'],
      rule: 'sanma',
    });

    expect(summarizeSessions([sessionWithEntry(), empty])).toEqual({
      entries: 1,
      sessions: 2,
    });
    expect(summarizeSessions([])).toEqual({ entries: 0, sessions: 0 });
  });
});

describe('summarizeImport', () => {
  it('reports the counts of an accepted file', () => {
    const sessions = [sessionWithEntry()];
    const summary = summarizeImport(
      exportAll({ sessions, settings: defaultSettings }, CREATED_AT),
    );

    expect(summary.ok && summary.counts).toEqual({ entries: 1, sessions: 1 });
    expect(summary.ok && summary.snapshot.sessions).toEqual(sessions);
    expect(summary.ok && summary.snapshot.settings).toEqual(defaultSettings);
  });

  it('reports why a file was rejected', () => {
    const summary = summarizeImport('{"version": 1,');

    expect(summary.ok).toBe(false);
    expect(summary.ok ? '' : summary.error).toContain('invalid JSON');
  });
});
