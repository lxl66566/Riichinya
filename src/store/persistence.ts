/**
 * Versioned localStorage persistence with valibot validation.
 *
 * A value lives under `riichinya:<name>:v<STORAGE_VERSION>`, and the stored
 * envelope `{ version, data }` is the only storage version: store payloads keep
 * no version of their own. A read tries the current key first and then the keys
 * of older versions; a value found there goes through the caller's `migrate`
 * hook and is rewritten under the current key. Anything corrupt, older than
 * `STORAGE_VERSION` without a `migrate` hook, or newer than this build falls
 * back to the caller's default instead of throwing.
 */
import { type Accessor, createSignal } from 'solid-js';
import * as v from 'valibot';

/** Prefix of every key this app owns; keeps foreign localStorage entries untouched. */
export const STORAGE_PREFIX = 'riichinya';
/** On-disk version of every stored envelope and of every storage key. */
export const STORAGE_VERSION = 1;
/** Coalescing window for `createPersistentSignal` writes. */
export const SAVE_DEBOUNCE_MS = 150;

export interface LoadOptions extends StorageOptions {
  /**
   * Upgrades a payload written by an older `version`. Return the upgraded data
   * for the current schema, or `undefined` to discard it.
   */
  migrate?: (data: unknown, fromVersion: number) => unknown;
}

/** A schema that accepts untrusted JSON and outputs `T`. */
export type PayloadSchema<T> = v.GenericSchema<unknown, T>;

export interface PersistentOptions<T> extends LoadOptions {
  /** Milliseconds between the last mutation and the flushed write. */
  debounceMs?: number;
  /**
   * Event target delivering `storage` events from other tabs; defaults to
   * `window` when a browser provides it.
   */
  events?: EventTarget;
  /**
   * Combines the local value with a value another tab wrote while local edits
   * are still pending. Without it, pending local edits win on the next flush.
   */
  merge?: (local: T, remote: T) => T;
  /**
   * Receives the outcome of the initial load before the signal returns, so a
   * store can preserve a payload that failed to load without reading it again.
   */
  onInspection?: (inspection: StoredInspection<T>) => void;
}

export interface PersistentSignal<T> {
  /** Cancels a pending debounced write after flushing it; drops event listeners. */
  dispose(): void;
  /** Writes a pending value immediately; false when storage rejected it. */
  flush(): boolean;
  /** True while the last flushed write was rejected; clears on the next success. */
  readonly lastWriteFailed: Accessor<boolean>;
  set(next: ((previous: T) => T) | T): void;
  readonly value: Accessor<T>;
}

/** Minimal localStorage surface, so tests can pass a fake. */
export interface StorageLike {
  getItem(key: string): null | string;
  removeItem(key: string): void;
  setItem(key: string, value: string): void;
}

export interface StorageOptions {
  /** Storage backend; defaults to `localStorage` when a browser provides it. */
  storage?: StorageLike;
  /**
   * Storage version this build reads and writes; defaults to `STORAGE_VERSION`.
   * Tests raise it to run the migration path of the next bump.
   */
  version?: number;
}

interface Envelope {
  data: unknown;
  version: number;
}

const warnedReasons = new Set<string>();

/** Outcome of inspecting a stored value without falling back. */
export type StoredInspection<T> =
  | { reason: string; state: 'rejected' }
  | { state: 'loaded'; value: T }
  | { state: 'missing' };

/**
 * Copies the raw stored text of one namespaced value to another, unchanged;
 * false when the source is absent or the backend rejects the copy. The source
 * is read from the current key or, when that is empty, from the newest older
 * version that holds it; the copy always lands on the target's current key.
 * Lets a caller keep a verbatim copy of a payload it cannot load before
 * overwriting the source.
 */
export function copyStoredRaw(
  source: string,
  target: string,
  options: StorageOptions = {},
): boolean {
  const storage = resolveStorage(options);
  if (!storage) {
    return false;
  }
  const version = resolveVersion(options);
  const found = findRaw(source, version, storage);
  if (!found) {
    return false;
  }
  try {
    storage.setItem(storageKey(target, version), found.raw);
    return true;
  } catch {
    return false;
  }
}

/**
 * Loads a value once and keeps a signal that mirrors it back to storage.
 * Writes coalesce over `debounceMs`, so dragging a stepper produces one write.
 * Another tab's write reaches this tab through the `storage` event: without
 * pending edits the signal adopts the other tab's value, with pending edits it
 * merges through `merge` (or keeps local edits when no merge is supplied) and
 * flushes the result back.
 */
export function createPersistentSignal<T>(
  name: string,
  schema: PayloadSchema<T>,
  fallback: T,
  options: PersistentOptions<T> = {},
): PersistentSignal<T> {
  const debounceMs = options.debounceMs ?? SAVE_DEBOUNCE_MS;
  const inspection = inspectStored(name, schema, options);
  const initial = loadedValue(name, inspection, fallback);
  options.onInspection?.(inspection);
  const [value, setValue] = createSignal(initial);
  const [writeFailed, setWriteFailed] = createSignal(false);
  let pending: undefined | { value: T };
  let timer: ReturnType<typeof setTimeout> | undefined;

  const flush = (): boolean => {
    if (timer !== undefined) {
      clearTimeout(timer);
      timer = undefined;
    }
    const next = pending;
    if (!next) {
      return true;
    }
    const ok = saveStored(name, schema, next.value, options);
    setWriteFailed(!ok);
    // A rejected write stays pending, so the next flush retries it instead of
    // silently dropping the value while storage keeps the previous one.
    if (ok) {
      pending = undefined;
    }
    return ok;
  };

  const schedule = (): void => {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
    timer = setTimeout(() => {
      timer = undefined;
      flush();
    }, debounceMs);
  };

  const set = (next: ((previous: T) => T) | T): void => {
    const resolved =
      typeof next === 'function' ? (next as (previous: T) => T)(value()) : next;
    setValue(() => resolved);
    pending = { value: resolved };
    schedule();
  };

  const pagehide = (): void => {
    flush();
  };

  const eventTarget =
    options.events ?? (typeof window === 'undefined' ? undefined : window);
  const onStorage = (event: Event): void => {
    const storageEvent = event as Partial<StorageEvent>;
    if (storageEvent.key !== storageKey(name, resolveVersion(options))) {
      return;
    }
    const remoteInspection = inspectStored(name, schema, options);
    if (remoteInspection.state !== 'loaded') {
      return;
    }
    const remote = remoteInspection.value;
    if (JSON.stringify(remote) === JSON.stringify(value())) {
      return;
    }
    if (pending === undefined) {
      setValue(() => remote);
      return;
    }
    const merged = options.merge ? options.merge(value(), remote) : value();
    setValue(() => merged);
    pending = { value: merged };
    schedule();
  };

  if (typeof window !== 'undefined') {
    // A tab can be hidden without unmounting the Solid root.
    window.addEventListener('pagehide', pagehide);
  }
  eventTarget?.addEventListener('storage', onStorage);

  return {
    dispose: () => {
      flush();
      eventTarget?.removeEventListener('storage', onStorage);
      if (typeof window !== 'undefined') {
        window.removeEventListener('pagehide', pagehide);
      }
    },
    flush,
    lastWriteFailed: writeFailed,
    set,
    value,
  };
}

/** Reads a stored value and reports whether this build could load it. */
export function inspectStored<T>(
  name: string,
  schema: PayloadSchema<T>,
  options: LoadOptions = {},
): StoredInspection<T> {
  const storage = resolveStorage(options);
  if (!storage) {
    return { state: 'missing' };
  }
  const version = resolveVersion(options);
  const found = findRaw(name, version, storage);
  if (!found) {
    return { state: 'missing' };
  }
  const envelope = readEnvelope(found.raw);
  if (!envelope) {
    return { reason: 'stored JSON is unreadable', state: 'rejected' };
  }
  if (envelope.version > version) {
    return {
      reason: 'stored data comes from a newer version',
      state: 'rejected',
    };
  }
  let data = envelope.data;
  if (envelope.version < version) {
    if (!options.migrate) {
      return {
        reason: `no migration from version ${String(envelope.version)}`,
        state: 'rejected',
      };
    }
    data = options.migrate(data, envelope.version);
  }
  const parsed = v.safeParse(schema, data);
  if (!parsed.success) {
    return {
      reason: 'stored data does not match the schema',
      state: 'rejected',
    };
  }
  rewriteUpgraded(
    name,
    version,
    found.key,
    envelope.version,
    parsed.output,
    storage,
  );
  return { state: 'loaded', value: parsed.output };
}

/** Reads and validates one namespaced value, falling back on any problem. */
export function loadStored<T>(
  name: string,
  schema: PayloadSchema<T>,
  fallback: T,
  options: LoadOptions = {},
): T {
  return loadedValue(name, inspectStored(name, schema, options), fallback);
}

/** Validates and writes one namespaced value; returns false when it was rejected. */
export function saveStored<T>(
  name: string,
  schema: PayloadSchema<T>,
  value: T,
  options: StorageOptions = {},
): boolean {
  const parsed = v.safeParse(schema, value);
  if (!parsed.success) {
    warnOnce(name, 'refusing to store data that does not match the schema');
    return false;
  }
  const storage = resolveStorage(options);
  if (!storage) {
    warnOnce(name, 'storage is unavailable');
    return false;
  }
  const version = resolveVersion(options);
  const envelope: Envelope = { data: parsed.output, version };
  try {
    storage.setItem(storageKey(name, version), JSON.stringify(envelope));
    clearWarnedReasons(name);
    return true;
  } catch {
    warnOnce(name, 'storage rejected the write');
    return false;
  }
}

export function storageKey(
  name: string,
  version: number = STORAGE_VERSION,
): string {
  return `${STORAGE_PREFIX}:${name}:v${String(version)}`;
}

/**
 * Keys one value may live under, current version first: a load falls back to
 * the older keys in this order and a wipe clears them all.
 */
export function storageKeys(
  name: string,
  version: number = STORAGE_VERSION,
): string[] {
  const keys = [storageKey(name, version)];
  for (let older = version - 1; older >= 1; older -= 1) {
    keys.push(storageKey(name, older));
  }
  return keys;
}

/**
 * A successful write means the storage works again, so the reasons of this key
 * are forgotten and recurring failures warn again instead of staying hidden.
 */
function clearWarnedReasons(name: string): void {
  const prefix = `${name}:`;
  for (const id of warnedReasons) {
    if (id.startsWith(prefix)) {
      warnedReasons.delete(id);
    }
  }
}

/**
 * Raw text of one value, preferring the current key over older-version keys.
 * The returned key is where the payload lives, so a migration can drop it.
 */
function findRaw(
  name: string,
  version: number,
  storage: StorageLike,
): undefined | { key: string; raw: string } {
  for (const key of storageKeys(name, version)) {
    let raw: null | string;
    try {
      raw = storage.getItem(key);
    } catch {
      return undefined;
    }
    if (raw !== null) {
      return { key, raw };
    }
  }
  return undefined;
}

/** Value of an inspection, warning once and falling back when it failed. */
function loadedValue<T>(
  name: string,
  inspection: StoredInspection<T>,
  fallback: T,
): T {
  if (inspection.state === 'loaded') {
    return inspection.value;
  }
  if (inspection.state === 'rejected') {
    warnOnce(name, inspection.reason);
  }
  return fallback;
}

function readEnvelope(raw: string): Envelope | undefined {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return undefined;
  }
  if (typeof parsed !== 'object' || parsed === null) {
    return undefined;
  }
  const { data, version } = parsed as Envelope;
  if (
    typeof version !== 'number' ||
    !Number.isInteger(version) ||
    version < 0
  ) {
    return undefined;
  }
  return { data, version };
}

function resolveStorage(options: StorageOptions): StorageLike | undefined {
  if (options.storage) {
    return options.storage;
  }
  try {
    return typeof window === 'undefined' ? undefined : window.localStorage;
  } catch {
    // Blocked storage (private mode, disabled cookies) behaves like no storage.
    return undefined;
  }
}

function resolveVersion(options: StorageOptions): number {
  return options.version ?? STORAGE_VERSION;
}

/**
 * Writes a value that came from an older key or envelope under the current key
 * and drops the old key, so its migration runs once. A rejected write leaves the
 * old key in place, because the current key still holds nothing.
 */
function rewriteUpgraded(
  name: string,
  version: number,
  sourceKey: string,
  sourceVersion: number,
  data: unknown,
  storage: StorageLike,
): void {
  const currentKey = storageKey(name, version);
  if (sourceKey === currentKey && sourceVersion === version) {
    return;
  }
  const envelope: Envelope = { data, version };
  try {
    storage.setItem(currentKey, JSON.stringify(envelope));
  } catch {
    return;
  }
  if (sourceKey !== currentKey) {
    try {
      storage.removeItem(sourceKey);
    } catch {
      // The migrated value already sits under the current key.
    }
  }
}

/** Storage failures repeat on every read, so each reason is reported once. */
function warnOnce(name: string, reason: string): void {
  const id = `${name}:${reason}`;
  if (warnedReasons.has(id)) {
    return;
  }
  warnedReasons.add(id);
  console.warn(
    `[storage] ${reason}; using the default value for ${storageKey(name)}.`,
  );
}
