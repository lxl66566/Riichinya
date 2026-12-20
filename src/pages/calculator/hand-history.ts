/**
 * Undo/redo stack of the calculator's hand input. Every committed edit is one
 * entry, including a whole palette gesture; the stacks hold whole states, so
 * undo restores sorting, melds and the winning marker together.
 */
import { createSignal, type Accessor } from 'solid-js';

import type { HandState } from './input/hand-state';

/** Oldest snapshots are dropped past this depth. */
const HISTORY_LIMIT = 100;

export interface HandHistory {
  canRedo: Accessor<boolean>;
  canUndo: Accessor<boolean>;
  redo(): void;
  /** Replaces the current state and drops both stacks, e.g. a restored draft. */
  reset(state: HandState): void;
  /** Records an edit; duplicates of the current state are ignored. */
  set(next: HandState): void;
  undo(): void;
  value: Accessor<HandState>;
}

export interface HandHistoryOptions {
  initial: HandState;
  /** Receives every state that becomes current, including undo and redo. */
  onCommit: (state: HandState) => void;
}

interface HistoryState {
  future: HandState[];
  past: HandState[];
  present: HandState;
}

export function createHandHistory(options: HandHistoryOptions): HandHistory {
  const [history, setHistory] = createSignal<HistoryState>({
    future: [],
    past: [],
    present: options.initial,
  });
  const value = (): HandState => history().present;
  const canUndo = (): boolean => history().past.length > 0;
  const canRedo = (): boolean => history().future.length > 0;
  const commit = (next: HistoryState): void => {
    setHistory(next);
    options.onCommit(next.present);
  };
  return {
    canRedo,
    canUndo,
    redo: () => {
      const current = history();
      const next = current.future.at(-1);
      if (next === undefined) {
        return;
      }
      commit({
        future: current.future.slice(0, -1),
        past: [...current.past, current.present],
        present: next,
      });
    },
    reset: next => {
      commit({ future: [], past: [], present: next });
    },
    set: next => {
      const current = history();
      if (sameHand(next, current.present)) {
        return;
      }
      commit({
        future: [],
        past: [...current.past, current.present].slice(-HISTORY_LIMIT),
        present: next,
      });
    },
    undo: () => {
      const current = history();
      const previous = current.past.at(-1);
      if (previous === undefined) {
        return;
      }
      commit({
        future: [...current.future, current.present],
        past: current.past.slice(0, -1),
        present: previous,
      });
    },
    value,
  };
}

/** States are plain data snapshots; equal payloads must not burn a history step. */
export function sameHand(a: HandState, b: HandState): boolean {
  return a === b || JSON.stringify(a) === JSON.stringify(b);
}
