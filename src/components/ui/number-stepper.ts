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
