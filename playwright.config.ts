import { defineConfig, devices } from '@playwright/test';

// Dedicated port: e2e never picks up a leftover dev server on the default one.
const port = '4317';
// Mirrors `base` in vite.config.ts; the dev server serves the app under it.
const baseURL = `http://127.0.0.1:${port}/mahjong-calculator/`;

export default defineConfig({
  forbidOnly: Boolean(process.env.CI),
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  retries: process.env.CI ? 1 : 0,
  testDir: './e2e',
  use: {
    baseURL,
    // Keep the trace of the first failing run for debugging.
    trace: 'retain-on-failure',
  },
  webServer: {
    command: `pnpm dev --host 127.0.0.1 --port ${port} --strictPort`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    url: baseURL,
  },
});
