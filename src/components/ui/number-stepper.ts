/** Integer typed into a stepper, clamped to its bounds; `undefined` when invalid. */
export function parseStepperText(
  text: string,
  min: number,
  max: number,
): number | undefined {
  const trimmed = text.trim();
  if (!/^[+-]?\d+$/.test(trimmed)) {
    return undefined;
  }
  const value = Number.parseInt(trimmed, 10);
  if (!Number.isSafeInteger(value)) {
    return undefined;
  }
  return Math.min(Math.max(value, min), max);
}

/**
 * Next value of one stepper press. A value outside the range moves toward it
 * from where it is, so an oversized value walks down instead of jumping to the
 * bound.
 */
export function stepValue(
  value: number,
  delta: number,
  min: number,
  max: number,
): number {
  const next = value + delta;
  return delta < 0
    ? Math.min(value, Math.max(min, next))
    : Math.max(value, Math.min(max, next));
}
