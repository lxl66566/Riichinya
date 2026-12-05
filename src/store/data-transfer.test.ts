import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import {
  exportAll,
  exportSchema,
  type ImportTarget,
  importAll,
} from './data-transfer';
import {
  addEntry,
  createSession,
  type Session,
  type SessionEntry,
} from './sessions';
import { defaultSettings, type Settings } from './settings';

const CREATED_AT = 1_700_000_000_000;

class RecordingTarget implements ImportTarget {
  sessions: readonly Session[] = [];
  settings: Settings = defaultSettings;

  replaceSessions(sessions: readonly Session[]): void {
    this.sessions = sessions;
  }

  replaceSettings(settings: Settings): void {
    this.settings = settings;
  }
}

/** `JSON.parse` yields `any`; validate straight back into the export shape. */
function parseExport(json: string) {
  return v.parse(exportSchema, JSON.parse(json));
}

function sampleSession(): Session {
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

describe('exportAll', () => {
  it('writes a self-describing document', () => {
    const sessions = [sampleSession()];
    const file = parseExport(
      exportAll({ sessions, settings: defaultSettings }, CREATED_AT),
    );

    expect(file.version).toBe(1);
    expect(file.exportedAt).toBe(new Date(CREATED_AT).toISOString());
    expect(file.settings).toEqual(defaultSettings);
    expect(file.sessions).toHaveLength(1);
    expect(file.sessions[0]?.uma).toEqual([15, 5, -5, -15]);
  });
});

describe('importAll', () => {
  it('round-trips settings and sessions', () => {
    const sessions = [sampleSession()];
    const settings: Settings = { locale: 'zh', rule: 'sanma' };
    const target = new RecordingTarget();

    expect(
      importAll(exportAll({ sessions, settings }, CREATED_AT), target),
    ).toEqual({ ok: true });
    expect(target.settings).toEqual(settings);
    expect(target.sessions).toEqual(sessions);
  });

  it('rejects broken JSON without touching the target', () => {
    const target = new RecordingTarget();
    const result = importAll('{"version": 1,', target);

    expect(result.ok).toBe(false);
    expect(result.ok ? '' : result.error).toContain('invalid JSON');
    expect(target.sessions).toEqual([]);
    expect(target.settings).toEqual(defaultSettings);
  });

  it('rejects an unknown file version and a broken payload', () => {
    const target = new RecordingTarget();
    const file = parseExport(
      exportAll({ sessions: [], settings: defaultSettings }),
    );
    const newer = { ...file, version: 2 };
    const badRule = { ...file, settings: { rule: 'chinese' } };

    expect(importAll(JSON.stringify(newer), target).ok).toBe(false);
    expect(importAll(JSON.stringify(badRule), target).ok).toBe(false);
    expect(target.sessions).toEqual([]);
  });

  it('accepts settings that still carry their own version field', () => {
    const target = new RecordingTarget();
    const file = parseExport(
      exportAll({ sessions: [], settings: defaultSettings }),
    );
    // Files written before the store dropped the payload version keep importing.
    const stale = { ...file, settings: { ...file.settings, version: 1 } };

    expect(importAll(JSON.stringify(stale), target)).toEqual({ ok: true });
    expect(target.settings).toEqual(defaultSettings);
  });

  it('rejects a session whose deltas reference unknown players', () => {
    const target = new RecordingTarget();
    const session = sampleSession();
    const broken: Session = {
      ...session,
      entries: [
        {
          createdAt: CREATED_AT + 1,
          deltas: { ghost: 1000 },
          id: 'entry-ghost',
          kind: 'adjust',
          label: '幽灵玩家',
          potDelta: 0,
        },
      ],
    };

    const result = importAll(
      exportAll({ sessions: [broken], settings: defaultSettings }),
      target,
    );
    expect(result.ok).toBe(false);
    expect(result.ok ? '' : result.error).toContain('unknown players');
    expect(target.sessions).toEqual([]);
  });

  it('rejects a list with repeated session ids', () => {
    const target = new RecordingTarget();
    const session = sampleSession();

    const result = importAll(
      exportAll({ sessions: [session, session], settings: defaultSettings }),
      target,
    );
    expect(result.ok).toBe(false);
    expect(result.ok ? '' : result.error).toContain('repeated session id');
    expect(target.sessions).toEqual([]);
  });
});
