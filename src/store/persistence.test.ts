import * as v from 'valibot';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { FakeStorage } from './fake-storage';
import {
  createPersistentSignal,
  loadStored,
  saveStored,
  storageKey,
  type StorageLike,
  type StoredInspection,
} from './persistence';

const pointsSchema = v.object({ points: v.number() });

/** A backend that refuses every write, as an exhausted quota does. */
const rejectingStorage: StorageLike = {
  getItem: () => null,
  removeItem: () => undefined,
  setItem: () => {
    throw new Error('quota exceeded');
  },
};

/** Backend that rejects writes while `exhausted` is set. */
class QuotaStorage extends FakeStorage {
  exhausted = true;

  override setItem(key: string, value: string): void {
    if (this.exhausted) {
      throw new Error('quota exceeded');
    }
    super.setItem(key, value);
  }
}

/** Version 0 stored the points as a string. */
function migrateOlderPoints(
  data: unknown,
  fromVersion: number,
): undefined | { points: number } {
  if (fromVersion > 0) {
    return undefined;
  }
  const { points } = data as { points: string };
  return { points: Number(points) };
}

/** The shipped build stored the points as a string under storage version 1. */
function migrateStoredPoints(
  data: unknown,
  fromVersion: number,
): undefined | { points: number } {
  if (fromVersion !== 1) {
    return undefined;
  }
  const { points } = data as { points: string };
  return { points: Number(points) };
}

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('loadStored', () => {
  it('round-trips a valid value under a namespaced versioned key', () => {
    const storage = new FakeStorage();

    expect(
      saveStored('round-trip', pointsSchema, { points: 42 }, { storage }),
    ).toBe(true);
    expect(storage.items.has('riichinya:round-trip:v1')).toBe(true);
    expect(
      loadStored('round-trip', pointsSchema, { points: 0 }, { storage }),
    ).toEqual({ points: 42 });
    expect(storageKey('round-trip')).toBe('riichinya:round-trip:v1');
  });

  it('returns the default for a missing key without logging', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    expect(
      loadStored(
        'missing',
        pointsSchema,
        { points: 7 },
        { storage: new FakeStorage() },
      ),
    ).toEqual({ points: 7 });
    expect(warn).not.toHaveBeenCalled();
  });

  it('falls back on unreadable JSON and logs the reason once', () => {
    const storage = new FakeStorage();
    storage.setItem(storageKey('broken-json'), '{"data": {');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    expect(
      loadStored('broken-json', pointsSchema, { points: 1 }, { storage }),
    ).toEqual({ points: 1 });
    expect(
      loadStored('broken-json', pointsSchema, { points: 1 }, { storage }),
    ).toEqual({ points: 1 });
    expect(warn).toHaveBeenCalledOnce();
  });

  it('falls back when the payload fails the schema', () => {
    const storage = new FakeStorage();
    storage.setItem(
      storageKey('wrong-shape'),
      JSON.stringify({ data: { points: 'high' }, version: 1 }),
    );
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    expect(
      loadStored('wrong-shape', pointsSchema, { points: 2 }, { storage }),
    ).toEqual({ points: 2 });
  });

  it('ignores data written by a newer version', () => {
    const storage = new FakeStorage();
    storage.setItem(
      storageKey('newer'),
      JSON.stringify({ data: { points: 9 }, version: 2 }),
    );
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    expect(
      loadStored('newer', pointsSchema, { points: 3 }, { storage }),
    ).toEqual({
      points: 3,
    });
  });

  it('uses the migrate hook for older versions and discards without one', () => {
    const storage = new FakeStorage();
    storage.setItem(
      storageKey('older'),
      JSON.stringify({ data: { points: '12' }, version: 0 }),
    );
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    expect(
      loadStored('older', pointsSchema, { points: 0 }, { storage }),
    ).toEqual({
      points: 0,
    });
    expect(
      loadStored(
        'older',
        pointsSchema,
        { points: 0 },
        {
          migrate: migrateOlderPoints,
          storage,
        },
      ),
    ).toEqual({ points: 12 });
    // The upgraded payload replaces the old envelope, so the hook runs once.
    expect(storage.getItem(storageKey('older'))).toBe(
      JSON.stringify({ data: { points: 12 }, version: 1 }),
    );
  });

  it('reads a payload from the previous key scheme and rewrites it', () => {
    const storage = new FakeStorage();
    // Exactly what the shipped build writes: key `:v1`, envelope version 1.
    storage.setItem(
      storageKey('upgraded'),
      JSON.stringify({ data: { points: '42' }, version: 1 }),
    );

    // The next build reads `:v2`; the miss falls back to `:v1` and migrates.
    expect(
      loadStored(
        'upgraded',
        pointsSchema,
        { points: 0 },
        {
          migrate: migrateStoredPoints,
          storage,
          version: 2,
        },
      ),
    ).toEqual({ points: 42 });
    expect(storage.getItem(storageKey('upgraded', 2))).toBe(
      JSON.stringify({ data: { points: 42 }, version: 2 }),
    );
    expect(storage.getItem(storageKey('upgraded'))).toBeNull();
  });

  it('prefers the current key over an older one', () => {
    const storage = new FakeStorage();
    storage.setItem(
      storageKey('both-keys'),
      JSON.stringify({ data: { points: 1 }, version: 1 }),
    );
    storage.setItem(
      storageKey('both-keys', 2),
      JSON.stringify({ data: { points: 2 }, version: 2 }),
    );

    expect(
      loadStored(
        'both-keys',
        pointsSchema,
        { points: 0 },
        {
          storage,
          version: 2,
        },
      ),
    ).toEqual({ points: 2 });
    // The older copy stays untouched, so it cannot shadow a later load.
    expect(storage.getItem(storageKey('both-keys'))).not.toBeNull();
  });

  it('keeps an unreadable payload under an older key', () => {
    const storage = new FakeStorage();
    storage.setItem(storageKey('broken-legacy'), '{"data":');
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    expect(
      loadStored(
        'broken-legacy',
        pointsSchema,
        { points: 5 },
        {
          storage,
          version: 2,
        },
      ),
    ).toEqual({ points: 5 });
    expect(storage.getItem(storageKey('broken-legacy'))).toBe('{"data":');
    expect(storage.getItem(storageKey('broken-legacy', 2))).toBeNull();
  });
});

describe('saveStored', () => {
  it('refuses to store a value that fails the schema', () => {
    const storage = new FakeStorage();
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    expect(
      saveStored(
        'invalid-write',
        pointsSchema,
        { points: Number.NaN },
        { storage },
      ),
    ).toBe(false);
    expect(storage.items.size).toBe(0);
  });

  it('reports a write the backend rejects', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    expect(
      saveStored(
        'quota',
        pointsSchema,
        { points: 1 },
        {
          storage: rejectingStorage,
        },
      ),
    ).toBe(false);
  });

  it('falls back without a storage backend', () => {
    expect(loadStored('no-backend', pointsSchema, { points: 5 })).toEqual({
      points: 5,
    });
    expect(saveStored('no-backend', pointsSchema, { points: 5 })).toBe(false);
  });

  it('warns once when there is no storage backend', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    expect(saveStored('no-backend-warn', pointsSchema, { points: 5 })).toBe(
      false,
    );
    expect(warn).toHaveBeenCalledOnce();
    expect(String(warn.mock.calls[0]?.[0])).toContain('storage is unavailable');
  });
});

describe('createPersistentSignal', () => {
  it('writes the current key and envelope version', () => {
    const storage = new FakeStorage();
    const signal = createPersistentSignal(
      'versioned-write',
      pointsSchema,
      { points: 0 },
      { storage, version: 2 },
    );

    signal.set({ points: 4 });
    expect(signal.flush()).toBe(true);
    expect(storage.getItem(storageKey('versioned-write', 2))).toBe(
      JSON.stringify({ data: { points: 4 }, version: 2 }),
    );
    signal.dispose();
  });

  it('reports the initial load outcome to onInspection', () => {
    const storage = new FakeStorage();
    saveStored('inspected', pointsSchema, { points: 5 }, { storage });
    const outcomes: StoredInspection<{ points: number }>[] = [];
    const signal = createPersistentSignal(
      'inspected',
      pointsSchema,
      { points: 0 },
      {
        onInspection: outcome => outcomes.push(outcome),
        storage,
      },
    );

    expect(outcomes).toEqual([{ state: 'loaded', value: { points: 5 } }]);
    expect(signal.value()).toEqual({ points: 5 });
    signal.dispose();
  });

  it('reports a rejected payload to onInspection before falling back', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const storage = new FakeStorage();
    storage.setItem(
      storageKey('inspected-bad'),
      JSON.stringify({ data: { points: 'five' }, version: 1 }),
    );
    const outcomes: StoredInspection<{ points: number }>[] = [];
    const signal = createPersistentSignal(
      'inspected-bad',
      pointsSchema,
      { points: 0 },
      {
        onInspection: outcome => outcomes.push(outcome),
        storage,
      },
    );

    expect(outcomes).toEqual([
      { reason: 'stored data does not match the schema', state: 'rejected' },
    ]);
    expect(signal.value()).toEqual({ points: 0 });
    signal.dispose();
  });

  it('coalesces writes inside the debounce window', async () => {
    vi.useFakeTimers();
    const storage = new FakeStorage();
    const signal = createPersistentSignal(
      'debounced',
      pointsSchema,
      { points: 0 },
      {
        debounceMs: 150,
        storage,
      },
    );

    signal.set({ points: 1 });
    signal.set({ points: 2 });
    expect(signal.value()).toEqual({ points: 2 });

    await vi.advanceTimersByTimeAsync(149);
    expect(storage.getItem(storageKey('debounced'))).toBeNull();

    await vi.advanceTimersByTimeAsync(1);
    expect(
      loadStored('debounced', pointsSchema, { points: 0 }, { storage }),
    ).toEqual({ points: 2 });

    signal.dispose();
  });

  it('writes pending value on flush and keeps the signal in sync', () => {
    const storage = new FakeStorage();
    const signal = createPersistentSignal(
      'flushed',
      pointsSchema,
      { points: 0 },
      {
        storage,
      },
    );

    signal.set(previous => ({ points: previous.points + 5 }));
    expect(signal.value()).toEqual({ points: 5 });
    signal.flush();
    expect(
      loadStored('flushed', pointsSchema, { points: 0 }, { storage }),
    ).toEqual({ points: 5 });

    signal.dispose();
  });

  it('flushes a pending value on dispose', () => {
    const storage = new FakeStorage();
    const signal = createPersistentSignal(
      'disposed',
      pointsSchema,
      { points: 0 },
      { storage },
    );

    signal.set({ points: 3 });
    signal.dispose();
    expect(
      loadStored('disposed', pointsSchema, { points: 0 }, { storage }),
    ).toEqual({ points: 3 });
  });

  it('reports a rejected write from flush', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const signal = createPersistentSignal(
      'rejected',
      pointsSchema,
      { points: 0 },
      { storage: rejectingStorage },
    );

    signal.set({ points: 1 });
    expect(signal.flush()).toBe(false);
    expect(signal.lastWriteFailed()).toBe(true);
    signal.dispose();
  });

  it('keeps a rejected write pending so a later flush retries it', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const storage = new QuotaStorage();
    const signal = createPersistentSignal(
      'quota-retry',
      pointsSchema,
      { points: 0 },
      { storage },
    );

    signal.set({ points: 1 });
    expect(signal.flush()).toBe(false);
    expect(signal.lastWriteFailed()).toBe(true);
    expect(storage.getItem(storageKey('quota-retry'))).toBeNull();

    storage.exhausted = false;
    expect(signal.flush()).toBe(true);
    expect(signal.lastWriteFailed()).toBe(false);
    expect(
      loadStored('quota-retry', pointsSchema, { points: 0 }, { storage }),
    ).toEqual({ points: 1 });

    signal.dispose();
  });

  it('adopts another tab write when nothing local is pending', () => {
    const storage = new FakeStorage();
    const events = new EventTarget();
    const signal = createPersistentSignal(
      'sync-idle',
      pointsSchema,
      { points: 0 },
      { events, storage },
    );

    storage.setItem(
      storageKey('sync-idle'),
      JSON.stringify({ data: { points: 7 }, version: 1 }),
    );
    events.dispatchEvent(
      Object.assign(new Event('storage'), { key: storageKey('sync-idle') }),
    );

    expect(signal.value()).toEqual({ points: 7 });
    signal.dispose();
  });

  it('merges an external write with pending local edits through merge', () => {
    const storage = new FakeStorage();
    const events = new EventTarget();
    const signal = createPersistentSignal(
      'sync-merge',
      pointsSchema,
      { points: 0 },
      {
        events,
        merge: (local, remote) => ({ points: local.points + remote.points }),
        storage,
      },
    );

    signal.set({ points: 1 });
    storage.setItem(
      storageKey('sync-merge'),
      JSON.stringify({ data: { points: 2 }, version: 1 }),
    );
    events.dispatchEvent(
      Object.assign(new Event('storage'), { key: storageKey('sync-merge') }),
    );

    expect(signal.value()).toEqual({ points: 3 });
    expect(signal.flush()).toBe(true);
    expect(storage.getItem(storageKey('sync-merge'))).toBe(
      JSON.stringify({ data: { points: 3 }, version: 1 }),
    );
    signal.dispose();
  });

  it('flags a rejected write again after a recovered one', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const storage = new QuotaStorage();
    const signal = createPersistentSignal(
      'quota-recovers',
      pointsSchema,
      { points: 0 },
      { storage },
    );

    signal.set({ points: 1 });
    signal.flush();
    storage.exhausted = false;
    signal.set({ points: 2 });
    expect(signal.flush()).toBe(true);
    expect(signal.lastWriteFailed()).toBe(false);

    // A successful write cleared the warned reason, so the new rejection logs again.
    storage.exhausted = true;
    signal.set({ points: 3 });
    expect(signal.flush()).toBe(false);
    expect(signal.lastWriteFailed()).toBe(true);
    const rejections = warn.mock.calls.filter(call =>
      String(call[0]).includes('storage rejected'),
    );
    expect(rejections).toHaveLength(2);

    signal.dispose();
  });
});
