import { afterEach, describe, expect, it, vi } from 'vitest';

import { FakeStorage } from '../../store/fake-storage';
import { storageKey } from '../../store/persistence';
import {
  HAND_DRAFT_STORAGE_NAME,
  HAND_DRAFT_VERSION,
  createHandInputDraft,
  defaultRuleOptions,
} from './input-state';
import {
  appendTiles,
  akaDoraCount,
  createHandState,
  toggleRedFive,
} from './input/hand';

afterEach(() => {
  vi.restoreAllMocks();
});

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

  it('discards a draft saved under another rule', () => {
    const storage = new FakeStorage();
    const sanma = createHandInputDraft('sanma', storage);
    sanma.set(
      appendTiles(createHandState('sanma', defaultRuleOptions()), ['3p', '4p']),
    );
    sanma.flush();

    const yonma = createHandInputDraft('yonma', storage);
    expect(yonma.value().rule).toBe('yonma');
    expect(yonma.value().closedTiles).toEqual([]);
  });

  it('discards a payload from an older schema version', () => {
    const storage = new FakeStorage();
    const stored = appendTiles(createHandState('yonma', defaultRuleOptions()), [
      '1m',
    ]);
    storage.setItem(
      storageKey(HAND_DRAFT_STORAGE_NAME),
      JSON.stringify({
        data: { hand: stored, version: HAND_DRAFT_VERSION - 1 },
        version: 1,
      }),
    );
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    expect(createHandInputDraft('yonma', storage).value().closedTiles).toEqual(
      [],
    );
  });
});
