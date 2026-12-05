/**
 * Versioned localStorage persistence with valibot validation.
 *
 * Every value lives under `mahjong-calc:<name>:v<STORAGE_VERSION>`. The stored
 * envelope is `{ version, data }`, so a payload that is copied out of storage
 * stays self-describing. Reads validate; anything corrupt, older than
 * `STORAGE_VERSION` without a `migrate` hook, or newer than this build falls
 * back to the caller's default instead of throwing.
 */
import { type Accessor, createSignal } from 'solid-js';
import * as v from 'valibot';

/** Prefix of every key this app owns; keeps foreign localStorage entries untouched. */
export const STORAGE_PREFIX = 'mahjong-calc';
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
  let pending: undefined | { value: T };
  let timer: ReturnType<typeof setTimeout> | undefined;

  const flush = (): boolean => {
    if (timer !== undefined) {
      clearTimeout(timer);
      timer = undefined;
    }
    const next = pending;
    pending = undefined;
    if (!next) {
      return true;
    }
    return saveStored(name, schema, next.value, options);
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
    set,
    value,
  };
}

/** Reads and validates one namespaced value, falling back on any problem. */
export function loadStored<T>(
  name: string,
  schema: PayloadSchema<T>,
  fallback: T,
  options: LoadOptions = {},
): T {
  const storage = resolveStorage(options);
  if (!storage) {
    return fallback;
  }
  let raw: null | string;
  try {
    raw = storage.getItem(storageKey(name));
  } catch {
    return fallback;
  }
  if (raw === null) {
    return fallback;
  }
  const envelope = readEnvelope(raw);
  if (!envelope) {
    warnOnce(name, 'stored JSON is unreadable');
    return fallback;
  }
  if (envelope.version > STORAGE_VERSION) {
    warnOnce(name, 'stored data comes from a newer version');
    return fallback;
  }
  let data = envelope.data;
  if (envelope.version < STORAGE_VERSION) {
    if (!options.migrate) {
      warnOnce(name, `no migration from version ${String(envelope.version)}`);
      return fallback;
    }
    data = options.migrate(data, envelope.version);
  }
  const parsed = v.safeParse(schema, data);
  if (!parsed.success) {
    warnOnce(name, 'stored data does not match the schema');
    return fallback;
  }
  return parsed.output;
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
    return false;
  }
  const envelope: Envelope = { data: parsed.output, version: STORAGE_VERSION };
  try {
    storage.setItem(storageKey(name), JSON.stringify(envelope));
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
