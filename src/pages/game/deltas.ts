/** Presentation and validation helpers shared by the score board and the entry log. */

export type DeltaTone = 'negative' | 'neutral' | 'positive';

/** Points gained by correcting a table total; the page logs it as an adjustment. */
export function correctionDelta(
  currentTotal: number,
  newTotal: number,
): number {
  return newTotal - currentTotal;
}

export function correctionLabel(playerName: string): string {
  return `修正 · ${playerName}`;
}

export function deltaTone(value: number): DeltaTone {
  const rounded = Math.round(value);
  if (rounded > 0) {
    return 'positive';
  }
  if (rounded < 0) {
    return 'negative';
  }
  return 'neutral';
}

/** Rounds to whole points and groups thousands, e.g. 12345 -> 12,345. */
export function formatPoints(value: number): string {
  const rounded = Math.round(value);
  const grouped = groupThousands(Math.abs(rounded));
  return rounded < 0 ? `-${grouped}` : grouped;
}

/** Parses a whole-point input; rejects empty text, decimals and exponents. */
export function parseIntegerInput(text: string): number | undefined {
  const trimmed = text.trim();
  if (!/^[+-]?\d+$/.test(trimmed)) {
    return undefined;
  }
  const value = Number.parseInt(trimmed, 10);
  return Number.isSafeInteger(value) ? value : undefined;
}

/** Signed form used for deltas and projections: +12,000, -8,000, 0. */
export function signedPoints(value: number): string {
  return Math.round(value) > 0
    ? `+${formatPoints(value)}`
    : formatPoints(value);
}

/** Sum of every delta; hand and draw entries must end at zero. */
export function sumDeltas(deltas: Readonly<Record<string, number>>): number {
  return Object.values(deltas).reduce((total, delta) => total + delta, 0);
}

function groupThousands(value: number): string {
  return String(value).replace(/\B(?=(?:\d{3})+(?!\d))/g, ',');
}
