import type { StorageLike } from './persistence';

/** In-memory `localStorage` stand-in for the store tests. */
export class FakeStorage implements StorageLike {
  readonly items = new Map<string, string>();

  getItem(key: string): null | string {
    return this.items.get(key) ?? null;
  }

  removeItem(key: string): void {
    this.items.delete(key);
  }

  setItem(key: string, value: string): void {
    this.items.set(key, value);
  }
}
