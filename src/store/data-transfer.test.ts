import * as v from 'valibot';
import { describe, expect, it, vi } from 'vitest';

import {
  createHandInputDraft,
  HAND_DRAFT_STORAGE_NAME,
} from '../pages/calculator/input-state';
import {
  applyImport,
  type DraftPayload,
  exportAll,
  exportSchema,
  type ImportTarget,
  readDraft,
  validateImport,
  writeDraft,
} from './data-transfer';
import { FakeStorage } from './fake-storage';
import { storageKey } from './persistence';
import {
  addEntry,
  type CalculatorHandDetail,
  createSession,
  type Session,
  type SessionEntry,
} from './sessions';
import { defaultSettings, type Settings } from './settings';

const CREATED_AT = 1_700_000_000_000;

class RecordingTarget implements ImportTarget {
  draft: DraftPayload | undefined;
  sessions: readonly Session[] = [];
  settings: Settings = defaultSettings;

  replaceDraft(draft: DraftPayload): boolean {
    this.draft = draft;
    return true;
  }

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

function sampleDraft(): DraftPayload {
  return { hand: createHandInputDraft('yonma', new FakeStorage()).value() };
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
      exportAll(
        { draft: sampleDraft(), sessions, settings: defaultSettings },
        CREATED_AT,
      ),
    );

    expect(file.version).toBe(1);
    expect(file.exportedAt).toBe(new Date(CREATED_AT).toISOString());
    expect(file.settings).toEqual(defaultSettings);
    expect(file.sessions).toHaveLength(1);
    expect(file.sessions[0]?.uma).toEqual([15, 5, -5, -15]);
    expect(file.draft).toEqual(sampleDraft());
  });
});

describe('validateImport', () => {
  it('returns settings and sessions from a valid file', () => {
    const sessions = [sampleSession()];
    const settings: Settings = { locale: 'zh', rule: 'sanma' };

    expect(
      validateImport(exportAll({ sessions, settings }, CREATED_AT)),
    ).toEqual({
      draft: 'none',
      ok: true,
      snapshot: { sessions, settings },
    });
  });

  it('returns the calculator draft as restored', () => {
    const draft = sampleDraft();

    expect(
      validateImport(
        exportAll(
          { draft, sessions: [], settings: defaultSettings },
          CREATED_AT,
        ),
      ),
    ).toEqual({
      draft: 'restored',
      ok: true,
      snapshot: { draft, sessions: [], settings: defaultSettings },
    });
  });

  it('keeps a calculator hand round number through export and import', () => {
    const session = createSession({
      createdAt: CREATED_AT,
      name: '回合牌局',
      playerNames: ['甲', '乙', '丙', '丁'],
      rule: 'yonma',
    });
    const deltas: Record<string, number> = {};
    for (const player of session.players) {
      deltas[player.id] = player === session.players[0] ? 12000 : -4000;
    }
    const detail: CalculatorHandDetail = {
      fu: 40,
      han: 1,
      honba: 0,
      points: 12000,
      roundNumber: 2,
      roundWind: 'east',
      source: 'calculator',
      winMethod: 'ron',
      yaku: ['riichi'],
    };
    const withEntry = addEntry(session, {
      createdAt: CREATED_AT + 1,
      deltas,
      detail,
      id: 'entry-round',
      kind: 'hand',
      label: '东2局 荣和',
      potDelta: 0,
    });
    const result = validateImport(
      exportAll(
        { sessions: [withEntry], settings: defaultSettings },
        CREATED_AT,
      ),
    );

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.snapshot.sessions[0]?.entries[0]?.detail).toEqual(detail);
  });

  it('skips a corrupt draft and keeps the rest', () => {
    const file = parseExport(
      exportAll({ sessions: [sampleSession()], settings: defaultSettings }),
    );
    const corrupt = { ...file, draft: { hand: { closedTiles: ['nope'] } } };

    expect(validateImport(JSON.stringify(corrupt))).toEqual({
      draft: 'skipped',
      ok: true,
      snapshot: { sessions: file.sessions, settings: defaultSettings },
    });
  });

  it('rejects broken JSON', () => {
    const result = validateImport('{"version": 1,');

    expect(result.ok).toBe(false);
    expect(result.ok ? '' : result.error).toContain('invalid JSON');
  });

  it('rejects an unknown file version and a broken payload', () => {
    const file = parseExport(
      exportAll({ sessions: [], settings: defaultSettings }),
    );
    const newer = { ...file, version: 2 };
    const badRule = { ...file, settings: { rule: 'chinese' } };

    expect(validateImport(JSON.stringify(newer)).ok).toBe(false);
    expect(validateImport(JSON.stringify(badRule)).ok).toBe(false);
  });

  it('accepts settings that still carry their own version field', () => {
    const file = parseExport(
      exportAll({ sessions: [], settings: defaultSettings }),
    );
    // Files written before the store dropped the payload version keep importing.
    const stale = { ...file, settings: { ...file.settings, version: 1 } };

    expect(validateImport(JSON.stringify(stale))).toEqual({
      draft: 'none',
      ok: true,
      snapshot: { sessions: [], settings: defaultSettings },
    });
  });

  it('rejects a session whose deltas reference unknown players', () => {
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

    const result = validateImport(
      exportAll({ sessions: [broken], settings: defaultSettings }),
    );
    expect(result.ok).toBe(false);
    expect(result.ok ? '' : result.error).toContain('unknown players');
  });

  it('rejects a list with repeated session ids', () => {
    const session = sampleSession();

    const result = validateImport(
      exportAll({ sessions: [session, session], settings: defaultSettings }),
    );
    expect(result.ok).toBe(false);
    expect(result.ok ? '' : result.error).toContain('repeated session id');
  });
});

describe('applyImport', () => {
  it('replaces settings, sessions and the optional draft', () => {
    const draft = sampleDraft();
    const target = new RecordingTarget();

    expect(
      applyImport(
        { draft, sessions: [sampleSession()], settings: defaultSettings },
        target,
      ),
    ).toBe(true);
    expect(target.settings).toEqual(defaultSettings);
    expect(target.sessions).toHaveLength(1);
    expect(target.draft).toEqual(draft);
  });

  it('reports a rejected draft write', () => {
    expect(
      applyImport(
        { draft: sampleDraft(), sessions: [], settings: defaultSettings },
        {
          replaceDraft: () => false,
          replaceSessions: () => undefined,
          replaceSettings: () => undefined,
        },
      ),
    ).toBe(false);
  });

  it('leaves settings and draft untouched when sessions reject the list', () => {
    const replaceSettings = vi.fn<() => void>();
    const replaceDraft = vi.fn<() => boolean>(() => true);

    expect(() => {
      applyImport(
        {
          draft: sampleDraft(),
          sessions: [sampleSession()],
          settings: defaultSettings,
        },
        {
          replaceDraft,
          replaceSessions: () => {
            throw new Error('sessions rejected');
          },
          replaceSettings,
        },
      );
    }).toThrow('sessions rejected');
    expect(replaceSettings).not.toHaveBeenCalled();
    expect(replaceDraft).not.toHaveBeenCalled();
  });
});

describe('readDraft and writeDraft', () => {
  it('round-trips the draft under its own key', () => {
    const storage = new FakeStorage();
    const draft = sampleDraft();

    expect(readDraft(storage)).toBeUndefined();
    expect(writeDraft(draft, storage)).toBe(true);
    expect(readDraft(storage)).toEqual(draft);
  });

  it('loads a draft stored under an older envelope version', () => {
    const storage = new FakeStorage();
    const draft = sampleDraft();
    storage.setItem(
      storageKey(HAND_DRAFT_STORAGE_NAME),
      JSON.stringify({ data: draft, version: 0 }),
    );

    expect(readDraft(storage)).toEqual(draft);
  });
});
