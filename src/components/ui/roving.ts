/**
 * Roving tabindex navigation shared by single-choice controls: one tab stop,
 * arrows wrap through the available items, Home/End jump to the ends.
 */
export function rovingIndex(
  available: readonly number[],
  current: number,
  key: string,
): number | undefined {
  if (available.length === 0) {
    return undefined;
  }
  if (key === 'Home') {
    return available[0];
  }
  if (key === 'End') {
    return available[available.length - 1];
  }
  const step =
    key === 'ArrowRight' || key === 'ArrowDown'
      ? 1
      : key === 'ArrowLeft' || key === 'ArrowUp'
        ? -1
        : 0;
  if (step === 0) {
    return undefined;
  }
  const position = available.indexOf(current);
  if (position < 0) {
    return step > 0 ? available[0] : available[available.length - 1];
  }
  return available[(position + step + available.length) % available.length];
}
