import { afterEach, describe, expect, it, vi } from 'vitest';

import { FakeStorage } from '../../store/fake-storage';
import { loadStored, storageKey } from '../../store/persistence';
import {
  HAND_DRAFT_STORAGE_NAME,
  createHandInputDraft,
  defaultRuleOptions,
  draftSchema,
  migrateHandDraft,
} from './input-state';
import { appendTiles } from './input/hand-mutations';
import { createHandState } from './input/hand-state';
import { akaDoraCount, toggleRedFive } from './input/red-fives';
import { applySituationPatch } from './input/situation';

afterEach(() => {
  vi.restoreAllMocks();
});

/** Storage whose writes reject while `exhausted` is true. */
class QuotaStorage extends FakeStorage {
  exhausted = true;

  override setItem(key: string, value: string): void {
    if (this.exhausted) {
      throw new Error('quota exceeded');
    }
    super.setItem(key, value);
  }
}

describe('createHandInputDraft', () => {
  it('starts with an empty hand for the requested rule', () => {
    const draft = createHandInputDraft('sanma', new FakeStorage());
    const value = draft.value();

    expect(value.rule).toBe('sanma');
    expect(value.closedTiles).toEqual([]);
    expect(value.winningTileSet).toBe(false);
    expect(value.rules).toEqual(defaultRuleOptions());
  });

  it('persists the last input under its own key and restores it', () => {
    const storage = new FakeStorage();
    const draft = createHandInputDraft('yonma', storage);
    const hand = appendTiles(createHandState('yonma', defaultRuleOptions()), [
      '1m',
      '2m',
      '3m',
    ]);

    draft.set(hand);
    draft.flush();

    expect(storage.getItem(storageKey(HAND_DRAFT_STORAGE_NAME))).not.toBeNull();
    expect(createHandInputDraft('yonma', storage).value().closedTiles).toEqual([
      '1m',
      '2m',
      '3m',
    ]);
  });

  it('persists a red five in the draft and counts it', () => {
    const storage = new FakeStorage();
    const draft = createHandInputDraft('yonma', storage);
    const hand = appendTiles(createHandState('yonma', defaultRuleOptions()), [
      '5p',
      '1p',
    ]);
    const red = toggleRedFive(hand, {
      index: hand.closedTiles.indexOf('5p'),
      kind: 'closed',
    });

    draft.set(red);
    draft.flush();

    expect(akaDoraCount(red)).toBe(1);
    const restored = createHandInputDraft('yonma', storage).value();
    expect(restored.closedTiles).toContain('0p');
    expect(akaDoraCount(restored)).toBe(1);
  });

  it('forwards a rejected draft write and clears it on a later success', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const storage = new QuotaStorage();
    const draft = createHandInputDraft('yonma', storage);
    draft.set(
      appendTiles(createHandState('yonma', defaultRuleOptions()), ['1m']),
    );

    draft.flush();
    expect(draft.lastWriteFailed()).toBe(true);
    expect(storage.getItem(storageKey(HAND_DRAFT_STORAGE_NAME))).toBeNull();

    storage.exhausted = false;
    draft.flush();
    expect(draft.lastWriteFailed()).toBe(false);
    expect(createHandInputDraft('yonma', storage).value().closedTiles).toEqual([
      '1m',
    ]);
    draft.dispose();
  });

  it('flushes a pending write on dispose', () => {
    const storage = new FakeStorage();
    const draft = createHandInputDraft('yonma', storage);
    const hand = appendTiles(createHandState('yonma', defaultRuleOptions()), [
      '9s',
    ]);

    draft.set(hand);
    draft.dispose();

    expect(storage.getItem(storageKey(HAND_DRAFT_STORAGE_NAME))).not.toBeNull();
    expect(createHandInputDraft('yonma', storage).value().closedTiles).toEqual([
      '9s',
    ]);
  });

  it('restores a draft saved under another rule with its own rule', () => {
    const storage = new FakeStorage();
    const sanma = createHandInputDraft('sanma', storage);
    sanma.set(
      appendTiles(createHandState('sanma', defaultRuleOptions()), ['3p', '4p']),
    );
    sanma.flush();

    const yonma = createHandInputDraft('yonma', storage);
    expect(yonma.value().rule).toBe('sanma');
    expect(yonma.value().closedTiles).toEqual(['3p', '4p']);
  });

  it('applies session defaults over the stored situation', () => {
    const storage = new FakeStorage();
    const draft = createHandInputDraft('yonma', storage);
    draft.set(
      applySituationPatch(
        appendTiles(createHandState('yonma', defaultRuleOptions()), ['1m']),
        { honba: 1, riichiSticks: 2, roundWind: 'west' },
      ),
    );
    draft.flush();

    const seeded = createHandInputDraft('yonma', storage, {
      honba: 3,
      riichiSticks: 1,
      roundWind: 'south',
    });
    expect(seeded.value().closedTiles).toEqual(['1m']);
    expect(seeded.value().honba).toBe(3);
    expect(seeded.value().riichiSticks).toBe(1);
    expect(seeded.value().roundWind).toBe('south');
  });

  it('keeps honba on a tenhou hand when defaults set it', () => {
    const storage = new FakeStorage();
    const draft = createHandInputDraft('yonma', storage);
    draft.set(
      applySituationPatch(createHandState('yonma', defaultRuleOptions()), {
        tenhou: true,
      }),
    );
    draft.flush();

    const seeded = createHandInputDraft('yonma', storage, { honba: 2 });
    expect(seeded.value().tenhou).toBe(true);
    expect(seeded.value().honba).toBe(2);
  });

  it('restores a draft written before the payload version was dropped', () => {
    const storage = new FakeStorage();
    const stored = appendTiles(createHandState('yonma', defaultRuleOptions()), [
      '1m',
      '2m',
    ]);
    // Exactly the payload the shipped build writes: the draft carried its own version.
    storage.setItem(
      storageKey(HAND_DRAFT_STORAGE_NAME),
      JSON.stringify({ data: { hand: stored, version: 1 }, version: 1 }),
    );

    expect(createHandInputDraft('yonma', storage).value().closedTiles).toEqual([
      '1m',
      '2m',
    ]);
  });

  it('keeps a stored draft across the next storage version', () => {
    const storage = new FakeStorage();
    const draft = createHandInputDraft('yonma', storage);
    draft.set(
      appendTiles(createHandState('yonma', defaultRuleOptions()), ['2m']),
    );
    draft.flush();

    const restored = loadStored(
      HAND_DRAFT_STORAGE_NAME,
      draftSchema,
      { hand: createHandState('yonma', defaultRuleOptions()) },
      { migrate: migrateHandDraft, storage, version: 2 },
    );
    expect(restored.hand.closedTiles).toEqual(['2m']);
    draft.dispose();
  });

  it('migrates a draft from storage version 0', () => {
    const storage = new FakeStorage();
    const stored = appendTiles(createHandState('yonma', defaultRuleOptions()), [
      '3m',
    ]);
    storage.setItem(
      storageKey(HAND_DRAFT_STORAGE_NAME),
      JSON.stringify({ data: { hand: stored }, version: 0 }),
    );

    // Without the hook the draft would fall back to an empty hand.
    const draft = createHandInputDraft('yonma', storage);
    expect(draft.value().closedTiles).toEqual(['3m']);
    const envelope = JSON.parse(
      storage.getItem(storageKey(HAND_DRAFT_STORAGE_NAME)) ?? 'null',
    ) as { version?: unknown };
    expect(envelope.version).toBe(1);
    draft.dispose();
  });
});
