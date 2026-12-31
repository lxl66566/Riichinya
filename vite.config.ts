import { execSync } from 'node:child_process';

import UnoCSS from 'unocss/vite';
import type { Plugin, UserConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import solidPlugin from 'vite-plugin-solid';
import { defineConfig } from 'vitest/config';

/** Identifies this build; `version.json` serves it, pages compare it against `__BUILD_ID__`. */
const BUILD_ID = buildId();

function buildId(): string {
  try {
    return execSync('git rev-parse --short HEAD').toString().trim();
  } catch {
    // A git-less build (tarball) still needs an id that differs per build.
    return `t${Date.now().toString(36)}`;
  }
}

/**
 * Emits `version.json` next to the app. The workbox precache globs skip the
 * extension, so the file always reaches the network and a page served from a
 * stale precache can still learn the deployed build.
 */
function versionJson(): Plugin {
  return {
    name: 'riichinya-version-json',
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'version.json',
        source: `${JSON.stringify({ id: BUILD_ID })}\n`,
      });
    },
  };
}

const config: UserConfig = defineConfig({
  // Relative base: one build runs at the domain root or any `/<repo>/` subpath.
  base: './',
  build: {
    target: 'esnext',
  },
  define: {
    __BUILD_ID__: JSON.stringify(BUILD_ID),
  },
  plugins: [
    UnoCSS(),
    solidPlugin(),
    versionJson(),
    // `base: './'` also drives the worker: the plugin adopts it as the worker
    // scope, the manifest start URL and its own script URL, so the precache and
    // the registration resolve against wherever the build is mounted.
    // `workbox-window` is a direct dependency because the virtual module that
    // registers the worker resolves it from the project root.
    VitePWA({
      manifest: {
        // Name, short name, description and start URL come from package.json
        // and `base`; the icon keeps its name because it lives in `public/`.
        background_color: '#f5f6f8',
        icons: [{ sizes: 'any', src: 'favicon.ico', type: 'image/x-icon' }],
        lang: 'zh-CN',
        theme_color: '#f5f6f8',
      },
      // The banner mounted in `App` imports `virtual:pwa-register/solid`, which
      // is what registers the worker; `auto` detects that import.
      registerType: 'prompt',
      workbox: {
        cleanupOutdatedCaches: true,
        // Every build artifact is precached, so the app works with no network
        // at all. The manifest and the icons it lists are added by the plugin.
        globPatterns: ['**/*.{css,html,jpg,js,svg}'],
        // Hash routing: every navigation opens the precached shell.
        navigateFallback: 'index.html',
      },
    }),
  ],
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
