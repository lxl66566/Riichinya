/** Joins class names, dropping absent entries. */
export function cx(
  ...parts: readonly (false | null | string | undefined)[]
): string {
  return parts
    .filter(part => typeof part === 'string' && part !== '')
    .join(' ');
}
