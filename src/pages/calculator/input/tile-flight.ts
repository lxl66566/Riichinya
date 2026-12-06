/**
 * Palette feedback: a ghost of the picked face flies from the palette into the
 * tray slot the appended tile landed in, and that slot reveals on arrival. Only
 * the fixed-position ghost and the slot animate, so appends never reflow.
 */
import type { HandInput, Tile } from '../../../core/types';
import { closedCapacity } from './hand-state';

/** Ghost journey length. */
const FLIGHT_MS = 280;
/** Slot reveal; runs with the flight so the face appears as the ghost lands. */
const REVEAL_MS = 180;

export interface AppendedFlight {
  /** Hand after the append; locates the landing slot together with `before`. */
  after: HandInput;
  before: HandInput;
  /** Palette face the ghost starts from. */
  origin: HTMLElement;
  tile: Tile;
}

export function flyAppendedTile(flight: AppendedFlight): void {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return;
  }
  const slot = landingSlot(flight);
  const ghostFace = tileFace(flight.origin);
  const slotFace = slot === undefined ? undefined : tileFace(slot);
  if (slot === undefined || slotFace === undefined || ghostFace === undefined) {
    return;
  }
  const from = ghostFace.getBoundingClientRect();
  const to = slotFace.getBoundingClientRect();
  if (from.width === 0 || to.width === 0) {
    return;
  }

  const ghost = ghostFace.cloneNode(true);
  if (!(ghost instanceof HTMLElement)) {
    return;
  }
  ghost.removeAttribute('aria-label');
  ghost.setAttribute('aria-hidden', 'true');
  ghost.classList.add('calc-tile--flying');
  ghost.style.cssText = `position: fixed; left: ${String(from.left)}px; top: ${String(from.top)}px; margin: 0; pointer-events: none; transform-origin: top left; transition: none; z-index: 40;`;
  document.body.append(ghost);

  const dx = to.left - from.left;
  const dy = to.top - from.top;
  const scale = to.width / from.width;
  // A small arc keeps the face from sliding through the cards between the two.
  const lift = Math.min(48, Math.abs(dy) * 0.3 + 12);
  const flightGhost = ghost.animate(
    [
      { offset: 0, opacity: 1, transform: 'translate(0px, 0px) scale(1)' },
      {
        offset: 0.55,
        opacity: 1,
        transform: `translate(${String(dx * 0.5)}px, ${String(dy * 0.5 - lift)}px) scale(${String((1 + scale) / 2)})`,
      },
      {
        offset: 1,
        opacity: 0.85,
        transform: `translate(${String(dx)}px, ${String(dy)}px) scale(${String(scale)})`,
      },
    ],
    { duration: FLIGHT_MS, easing: 'cubic-bezier(0.22, 0.61, 0.36, 1)' },
  );
  const dropGhost = (): void => {
    ghost.remove();
  };
  flightGhost.addEventListener('finish', dropGhost);
  flightGhost.addEventListener('cancel', dropGhost);

  slot.animate(
    [
      { offset: 0, opacity: 0, transform: 'scale(0.72)' },
      { offset: 0.6, opacity: 0, transform: 'scale(0.72)' },
      { offset: 1, opacity: 1, transform: 'scale(1)' },
    ],
    { duration: FLIGHT_MS + REVEAL_MS, easing: 'ease-out' },
  );
}

/**
 * Tray element the appended tile landed in. `appendTile` fills the concealed
 * hand while it has room and the winning slot otherwise, so the room left in
 * `before` picks the slot kind; the sorted hand makes the tile's index stable.
 */
function landingSlot(flight: AppendedFlight): HTMLElement | undefined {
  const tray = document.querySelector<HTMLElement>('.calc-tray');
  if (tray === null) {
    return undefined;
  }
  if (flight.before.closedTiles.length >= closedCapacity(flight.before)) {
    return tray.querySelector<HTMLElement>('.calc-tile--winning') ?? undefined;
  }
  const index = flight.after.closedTiles.lastIndexOf(flight.tile);
  if (index < 0) {
    return undefined;
  }
  return (
    tray.querySelector<HTMLElement>(`[data-tray-index="${String(index)}"]`) ??
    undefined
  );
}

function tileFace(node: HTMLElement): HTMLElement | undefined {
  if (node.matches('.tile')) {
    return node;
  }
  return node.querySelector<HTMLElement>('.tile') ?? undefined;
}
