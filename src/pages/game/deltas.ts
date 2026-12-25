import type { Locale } from '../../i18n/locale';
import { messagesFor } from '../../i18n/messages';
/** Presentation and validation helpers shared by the score board and the entry log. */
import {
  RIICHI_STICK_VALUE,
  type Session,
  type SessionEntry,
  sessionPot,
} from '../../store/sessions';

export type DeltaTone = 'negative' | 'neutral' | 'positive';

/** Points gained by correcting a table total; the page logs it as an adjustment. */
export function correctionDelta(
  currentTotal: number,
  newTotal: number,
): number {
  return newTotal - currentTotal;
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

/**
 * Chip tone class of a delta. Static values feed the uno extractor, which
 * scans JSX only, so this file needs an explicit include for the shortcut
 * names below.
 */
// @unocss-include
export const DELTA_CHIP_CLASS: Record<DeltaTone, string> = {
  negative: 'game-chip--negative',
  neutral: 'game-chip--neutral',
  positive: 'game-chip--positive',
};

/** One-line deltas of an entry, e.g. `甲 +3,900 · 乙 -3,900 · 供托 +1,000`. */
export function entryDeltaSummary(
  session: Session,
  entry: SessionEntry,
  locale: Locale,
): string {
  const parts = session.players.map(
    player => `${player.name} ${signedPoints(entry.deltas[player.id] ?? 0)}`,
  );
  if (entry.potDelta !== 0) {
    parts.push(
      `${messagesFor(locale).riichiSticks} ${signedPoints(entry.potDelta)}`,
    );
  }
  return parts.join(' · ');
}

/** Rounds to whole points and groups thousands, e.g. 12345 -> 12,345. */
export function formatPoints(value: number): string {
  const rounded = Math.round(value);
  const grouped = groupThousands(Math.abs(rounded));
  return rounded < 0 ? `-${grouped}` : grouped;
}

/** Parses a whole-point input; rejects empty text, decimals and exponents. */
export function parseIntegerInput(text: string): number | undefined {
  const trimmed = normalizeIntegerText(text);
  if (!/^[+-]?\d+$/.test(trimmed)) {
    return undefined;
  }
  const value = Number.parseInt(trimmed, 10);
  return Number.isSafeInteger(value) ? value : undefined;
}

/**
 * Sticks are the pot unit, but a manual entry can leave a pot that is not a
 * whole number of sticks; such pots show as raw points instead.
 */
export function potText(session: Session): string {
  const pot = sessionPot(session);
  return pot % RIICHI_STICK_VALUE === 0
    ? String(pot / RIICHI_STICK_VALUE)
    : formatPoints(pot);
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

/** Minus signs of mobile and typographic keyboards, all read as the ASCII one. */
const UNICODE_MINUS = /[\u2013\u2014\u2212\uFF0D]/g;

/**
 * Maps a raw input value back to ASCII digits and sign. `PointsField` accepts
 * any of these minus signs because negative deltas are normal input.
 */
export function normalizeIntegerText(text: string): string {
  return text.replace(UNICODE_MINUS, '-').trim();
}
