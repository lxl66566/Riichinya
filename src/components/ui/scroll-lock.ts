/**
 * Shared page scroll lock for modal dialogs and fullscreen overlays. Hiding the
 * root overflow stops the page from scrolling, including on touch engines that
 * ignore the top layer, and padding the body keeps the layout from shifting when
 * the scrollbar goes away.
 */
let openLocks = 0;
let savedOverflow = '';
let savedPaddingRight = '';

export function lockPageScroll(): void {
  if (openLocks === 0) {
    const root = document.documentElement;
    const scrollbar = window.innerWidth - root.clientWidth;
    savedOverflow = root.style.overflow;
    savedPaddingRight = document.body.style.paddingRight;
    root.style.overflow = 'hidden';
    if (scrollbar > 0) {
      const padding =
        Number.parseFloat(getComputedStyle(document.body).paddingRight) || 0;
      document.body.style.paddingRight = `${String(padding + scrollbar)}px`;
    }
  }
  openLocks += 1;
}

export function unlockPageScroll(): void {
  openLocks = Math.max(0, openLocks - 1);
  if (openLocks === 0) {
    document.documentElement.style.overflow = savedOverflow;
    document.body.style.paddingRight = savedPaddingRight;
  }
}
