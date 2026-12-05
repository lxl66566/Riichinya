import { test } from '@playwright/test';

/**
 * Blocked on the calculator result panel: `src/pages/calculator/CalculatorPage.tsx`
 * is still a heading-only stub and imports none of the scoring modules, so a hand
 * cannot be entered or scored through the UI yet. The lane that wires the result
 * panel replaces this placeholder with the palette/keyboard hand flow plus the
 * session round trip.
 */
test.skip('calculator scores a known hand and records it into a session', () => {
  // Intentionally empty: see the module comment for the blocking reason.
});
