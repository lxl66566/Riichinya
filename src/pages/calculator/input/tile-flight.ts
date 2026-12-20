/**
 * Palette feedback: a ghost of each picked face flies from the palette into
 * the tray slot the appended tile landed in, and that slot reveals on arrival.
 * Only the fixed-position ghost and the slot animate, so appends never reflow.
 */
import type { LandingSlot } from './hand-mutations';

/** Ghost journey length. */
const FLIGHT_MS = 280;
/** Slot reveal; runs with the flight so the face appears as the ghost lands. */
const REVEAL_MS = 180;
/** Gap between the faces of one multi-tile gesture. */
const STAGGER_MS = 30;

export interface TileFlight {
  /** Palette face the ghost starts from. */
  origin: HTMLElement;
  /** Tray slot the appended tile landed in. */
  slot: LandingSlot;
}

/** Flies every face of one palette gesture, staggered in pick order. */
export function flyAppendedTiles(
  flights: readonly TileFlight[],
  tray: HTMLElement | undefined,
): void {
  if (
    tray === undefined ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    return;
  }
  for (const [index, flight] of flights.entries()) {
    flyOne(flight, tray, index * STAGGER_MS);
  }
}

function flyOne(flight: TileFlight, tray: HTMLElement, delay: number): void {
  const slot = slotElement(tray, flight.slot);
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
    {
      delay,
      duration: FLIGHT_MS,
      easing: 'cubic-bezier(0.22, 0.61, 0.36, 1)',
      fill: 'backwards',
    },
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
    {
      delay,
      duration: FLIGHT_MS + REVEAL_MS,
      easing: 'ease-out',
      fill: 'backwards',
    },
  );
}

/** Tray element of the slot an appended tile landed in. */
function slotElement(
  tray: HTMLElement,
  slot: LandingSlot,
): HTMLElement | undefined {
  if (slot.kind === 'winning') {
    return tray.querySelector<HTMLElement>('.calc-tile--winning') ?? undefined;
  }
  return (
    tray.querySelector<HTMLElement>(
      `[data-tray-index="${String(slot.index)}"]`,
    ) ?? undefined
  );
}

function tileFace(node: HTMLElement): HTMLElement | undefined {
  if (node.matches('.tile')) {
    return node;
  }
  return node.querySelector<HTMLElement>('.tile') ?? undefined;
}
