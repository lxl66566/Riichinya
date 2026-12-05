import UnoCSS from 'unocss/vite';
import type { UserConfig } from 'vite';
import solidPlugin from 'vite-plugin-solid';
import { defineConfig } from 'vitest/config';

const config: UserConfig = defineConfig({
  // Relative base: one build runs at the domain root or any `/<repo>/` subpath.
  base: './',
  build: {
    target: 'esnext',
  },
  plugins: [UnoCSS(), solidPlugin()],
  resolve: { tsconfigPaths: true },
  server: {
    port: 3000,
  },
  test: {
    environment: 'node',
    // Playwright specs in e2e/ run through `pnpm test:e2e`.
    include: ['src/**/*.{test,spec}.{ts,tsx}'],
  },
});

export default config;
