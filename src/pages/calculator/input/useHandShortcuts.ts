import { createSignal, onCleanup, onMount, type Accessor } from 'solid-js';

import type { Tile } from '../../../core/types';
import { HONOR_TILES, RED_FIVE, SUIT_TILES, type Suit } from './tiles';

export interface HandShortcuts {
  buffer: Accessor<string>;
  closeHelp: () => void;
  helpOpen: Accessor<boolean>;
  openHelp: () => void;
}

export interface HandShortcutsOptions {
  onAppend: (tiles: readonly Tile[]) => void;
  onClear: () => void;
  onRedo: () => void;
  onRemoveLast: () => void;
  onUndo: () => void;
}

/** Digits idle for this long start a new entry instead of joining old ones. */
const BUFFER_TIMEOUT_MS = 2000;

const ARROWS: Record<string, number> = {
  ArrowDown: 1,
  ArrowLeft: -1,
  ArrowRight: 1,
  ArrowUp: -1,
};

/** Containers whose focus lets the arrow shortcuts drive the palette. */
const ARROW_TARGETS = '[data-calc-palette], [data-calc-tray]';

/**
 * Desktop keyboard entry: `123m` appends a run, `0p` a red five, Ctrl+Z undoes,
 * Ctrl+Shift+Z or Ctrl+Y redoes, Backspace removes the last tile, Delete clears.
 * Arrows move focus through the palette only while focus sits on the body, the
 * tray or a palette; interactive controls keep their own arrow keys. Keys are
 * ignored while a modal surface is open or a text field owns focus, so mobile
 * and assistive input keep native behaviour.
 */
export function useHandShortcuts(options: HandShortcutsOptions): HandShortcuts {
  const [buffer, setBuffer] = createSignal('');
  const [helpOpen, setHelpOpen] = createSignal(false);
  let bufferTimer: ReturnType<typeof setTimeout> | undefined;

  const cancelBufferTimer = (): void => {
    if (bufferTimer !== undefined) {
      clearTimeout(bufferTimer);
      bufferTimer = undefined;
    }
  };
  const clearBuffer = (): void => {
    cancelBufferTimer();
    setBuffer('');
  };
  const restartBufferTimer = (): void => {
    cancelBufferTimer();
    bufferTimer = setTimeout(() => {
      bufferTimer = undefined;
      setBuffer('');
    }, BUFFER_TIMEOUT_MS);
  };
  const appendDigit = (digit: string): void => {
    setBuffer(previous => `${previous}${digit}`);
    restartBufferTimer();
  };
  const popDigit = (): void => {
    const next = buffer().slice(0, -1);
    setBuffer(next);
    if (next.length === 0) {
      cancelBufferTimer();
    } else {
      restartBufferTimer();
    }
  };

  const commit = (suit: 'z' | Suit): void => {
    const digits = buffer();
    clearBuffer();
    if (digits.length === 0) {
      return;
    }
    const tiles: Tile[] = [];
    for (const digit of digits) {
      const number = Number(digit);
      if (suit === 'z') {
        const honor = HONOR_TILES[number - 1];
        if (honor === undefined) {
          return;
        }
        tiles.push(honor);
        continue;
      }
      if (number === 0) {
        tiles.push(RED_FIVE[suit]);
        continue;
      }
      const tile = SUIT_TILES[suit][number - 1];
      if (tile === undefined) {
        return;
      }
      tiles.push(tile);
    }
    options.onAppend(tiles);
  };

  const handler = (event: KeyboardEvent): void => {
    if (event.defaultPrevented || event.isComposing) {
      return;
    }
    const toggleKey =
      (event.key === '?' || event.key === '/') &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey;
    // The help sheet is modal, so its toggle key is handled before the guard.
    if (toggleKey && helpOpen()) {
      clearBuffer();
      setHelpOpen(false);
      event.preventDefault();
      return;
    }
    if (ownsFocus(event.target) || modalDialogOpen()) {
      return;
    }
    if (event.ctrlKey || event.metaKey) {
      if (!event.altKey) {
        const modified = event.key.toLowerCase();
        if (modified === 'z') {
          event.preventDefault();
          clearBuffer();
          if (event.shiftKey) {
            options.onRedo();
          } else {
            options.onUndo();
          }
          return;
        }
        if (modified === 'y' && event.ctrlKey) {
          event.preventDefault();
          clearBuffer();
          options.onRedo();
          return;
        }
      }
      return;
    }
    if (event.altKey) {
      return;
    }
    const key = event.key;
    if (/^\d$/.test(key)) {
      appendDigit(key);
      event.preventDefault();
      return;
    }
    if (key === 'm' || key === 'p' || key === 's' || key === 'z') {
      commit(key);
      event.preventDefault();
      return;
    }
    if (key === 'Backspace') {
      if (buffer().length > 0) {
        popDigit();
      } else {
        options.onRemoveLast();
      }
      event.preventDefault();
      return;
    }
    if (key === 'Delete') {
      clearBuffer();
      options.onClear();
      event.preventDefault();
      return;
    }
    if (key === '?' || key === '/') {
      clearBuffer();
      setHelpOpen(previous => !previous);
      event.preventDefault();
      return;
    }
    if (key === 'Escape') {
      clearBuffer();
      setHelpOpen(false);
      return;
    }
    const step = ARROWS[key];
    if (step !== undefined) {
      // Interactive controls keep their own arrow keys; only the body, the
      // tray and a palette hand arrows to the palette navigation.
      if (!handlesArrows(event.target)) {
        return;
      }
      clearBuffer();
      movePaletteFocus(step, paletteScope(event.target));
      event.preventDefault();
    }
  };

  const clearOnBlur = (): void => {
    clearBuffer();
  };
  const clearOnPointer = (): void => {
    clearBuffer();
  };

  onMount(() => {
    window.addEventListener('blur', clearOnBlur);
    window.addEventListener('focusin', clearOnBlur);
    window.addEventListener('keydown', handler);
    document.addEventListener('pointerdown', clearOnPointer);
  });
  onCleanup(() => {
    window.removeEventListener('blur', clearOnBlur);
    window.removeEventListener('focusin', clearOnBlur);
    window.removeEventListener('keydown', handler);
    document.removeEventListener('pointerdown', clearOnPointer);
    cancelBufferTimer();
  });

  return {
    buffer,
    closeHelp: () => {
      setHelpOpen(false);
    },
    helpOpen,
    openHelp: () => {
      setHelpOpen(true);
    },
  };
}

/** Whether the focused element belongs to the body, the tray or a palette. */
function handlesArrows(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  return (
    target === document.body ||
    target === document.documentElement ||
    target.closest(ARROW_TARGETS) !== null
  );
}

/** True while a modal surface is open, even when focus stays on the body. */
function modalDialogOpen(): boolean {
  return (
    document.querySelector(
      'dialog[open], [role="dialog"][aria-modal="true"]',
    ) !== null
  );
}

function movePaletteFocus(step: number, scope: ParentNode): void {
  const buttons = [
    ...scope.querySelectorAll<HTMLButtonElement>('[data-palette-tile]'),
  ].filter(button => button.getAttribute('aria-disabled') !== 'true');
  if (buttons.length === 0) {
    return;
  }
  const active = document.activeElement;
  const index = buttons.findIndex(button => button === active);
  const next =
    index < 0
      ? step > 0
        ? 0
        : buttons.length - 1
      : (index + step + buttons.length) % buttons.length;
  buttons[next]?.focus();
}

function ownsFocus(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  if (
    target.closest('dialog[open], [role="dialog"][aria-modal="true"]') !== null
  ) {
    return true;
  }
  return (
    target instanceof HTMLInputElement ||
    target instanceof HTMLSelectElement ||
    target instanceof HTMLTextAreaElement ||
    target.isContentEditable
  );
}

/** The palette a focused element sits in; body and tray keys use the document. */
function paletteScope(target: EventTarget | null): ParentNode {
  if (target instanceof Element) {
    const scope = target.closest('[data-calc-palette]');
    if (scope !== null) {
      return scope;
    }
  }
  return document;
}
