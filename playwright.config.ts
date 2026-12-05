import { defineConfig, devices } from '@playwright/test';

// Port is overridable so parallel checkouts do not collide on one server.
const port = process.env.PW_PORT ?? '4317';
// Mirrors `base` in vite.config.ts; the preview server serves the built site.
// The build uses a relative base, so it is served from the root here; a nested
// mount is covered by asserting that built asset URLs stay relative.
const baseURL = `http://127.0.0.1:${port}/`;
// Retries hide deterministic failures, so a run opts in explicitly. Only a flake
// hunt should raise this above 0.
const retries = count(process.env.PW_RETRIES, 0);
// Reusing a server on the fixed port can silently test another checkout, so the
// opt-in is explicit and never implied by `CI`.
const reuseExistingServer = process.env.PW_REUSE_SERVER === '1';

/** Reads a non-negative integer env override. */
function count(value: string | undefined, fallback: number): number {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 0 ? parsed : fallback;
}

export default defineConfig({
  // Every test finishes in a few seconds; a stale locator must not hold a slot
  // for the 30s default.
  expect: { timeout: 5_000 },
  forbidOnly: Boolean(process.env.CI),
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  reporter: process.env.CI
    ? [['list'], ['github'], ['html', { open: 'never' }]]
    : 'list',
  retries,
  testDir: './e2e',
  testMatch: '**/*.spec.ts',
  timeout: 20_000,
  use: { baseURL, trace: 'retain-on-failure' },
  webServer: {
    // E2E covers the built site, not the dev server's module graph.
    command: `pnpm build && pnpm serve --host 127.0.0.1 --port ${port} --strictPort`,
    reuseExistingServer,
    timeout: 120_000,
    url: baseURL,
  },
});
