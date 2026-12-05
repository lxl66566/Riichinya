/**
 * Versioned localStorage persistence with valibot validation.
 *
 * Every value lives under `riichinya:<name>:v<STORAGE_VERSION>`. The stored
 * envelope is `{ version, data }`, so a payload that is copied out of storage
 * stays self-describing. Reads validate; anything corrupt, older than
 * `STORAGE_VERSION` without a `migrate` hook, or newer than this build falls
 * back to the caller's default instead of throwing.
 */
import { type Accessor, createSignal } from 'solid-js';
import * as v from 'valibot';

/** Prefix of every key this app owns; keeps foreign localStorage entries untouched. */
export const STORAGE_PREFIX = 'riichinya';
/** On-disk version of the envelope and of the key namespace. */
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

export interface PersistentOptions extends LoadOptions {
  /** Milliseconds between the last mutation and the flushed write. */
  debounceMs?: number;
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
 * Copies the raw stored text of one namespaced key to another, unchanged;
 * false when the source is absent or the backend rejects the copy. Lets a
 * caller keep a verbatim copy of a payload it cannot load before overwriting
 * the source.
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
  let raw: null | string;
  try {
    raw = storage.getItem(storageKey(source));
  } catch {
    return false;
  }
  if (raw === null) {
    return false;
  }
  try {
    storage.setItem(storageKey(target), raw);
    return true;
  } catch {
    return false;
  }
}

/**
 * Loads a value once and keeps a signal that mirrors it back to storage.
 * Writes coalesce over `debounceMs`, so dragging a stepper produces one write.
 */
export function createPersistentSignal<T>(
  name: string,
  schema: PayloadSchema<T>,
  fallback: T,
  options: PersistentOptions = {},
): PersistentSignal<T> {
  const debounceMs = options.debounceMs ?? SAVE_DEBOUNCE_MS;
  const initial = loadStored(name, schema, fallback, options);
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

  const set = (next: ((previous: T) => T) | T): void => {
    const resolved =
      typeof next === 'function' ? (next as (previous: T) => T)(value()) : next;
    setValue(() => resolved);
    pending = { value: resolved };
    if (timer !== undefined) {
      clearTimeout(timer);
    }
    timer = setTimeout(() => {
      timer = undefined;
      flush();
    }, debounceMs);
  };

  const pagehide = (): void => {
    flush();
  };

  if (typeof window !== 'undefined') {
    // A tab can be hidden without unmounting the Solid root.
    window.addEventListener('pagehide', pagehide);
  }

  return {
    dispose: () => {
      flush();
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
  let raw: null | string;
  try {
    raw = storage.getItem(storageKey(name));
  } catch {
    return { state: 'missing' };
  }
  if (raw === null) {
    return { state: 'missing' };
  }
  const envelope = readEnvelope(raw);
  if (!envelope) {
    return { reason: 'stored JSON is unreadable', state: 'rejected' };
  }
  if (envelope.version > STORAGE_VERSION) {
    return {
      reason: 'stored data comes from a newer version',
      state: 'rejected',
    };
  }
  let data = envelope.data;
  if (envelope.version < STORAGE_VERSION) {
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
  return { state: 'loaded', value: parsed.output };
}

/** Reads and validates one namespaced value, falling back on any problem. */
export function loadStored<T>(
  name: string,
  schema: PayloadSchema<T>,
  fallback: T,
  options: LoadOptions = {},
): T {
  const inspection = inspectStored(name, schema, options);
  if (inspection.state === 'loaded') {
    return inspection.value;
  }
  if (inspection.state === 'rejected') {
    warnOnce(name, inspection.reason);
  }
  return fallback;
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
  const envelope: Envelope = { data: parsed.output, version: STORAGE_VERSION };
  try {
    storage.setItem(storageKey(name), JSON.stringify(envelope));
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
