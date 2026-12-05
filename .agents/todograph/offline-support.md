---
id: offline-support
description: Make the app fully usable offline via a service worker precaching the build
status: done
priority: 2
type: task
tags: [pwa, offline]
created_at: 2026-12-05T20:17:27.338942Z
updated_at: 2026-12-05T21:22:34.1264239Z
done_at: 2026-12-05T21:22:34.1264239Z
---
The app is a pure-frontend SolidJS build already stored entirely in the browser; make it work with no network at all.

Next slice: add a service worker (or PWA manifest) that precaches the built assets (hashed filenames, so cache-first works naturally with a Vite `base: './'` build), handle cache invalidation on new deploys (SWR or version-keyed cleanup), and add an offline-capable check to e2e. Keep the GitHub Pages deploy without 404 rewrites; verify an offline reload shows a functional calculator and game page.
Implemented with vite-plugin-pwa 2.0 (workbox generateSW, registerType 'prompt'). Precache covers every build artifact (index.html, hashed js/css, tile svgs, favicon.ico, manifest.webmanifest, 36 entries / 597 KiB) with cleanupOutdatedCaches and navigateFallback 'index.html' for hash routing. With base './' the plugin derives scope './', start_url './', buildBase './' and a './sw.js' script URL, so the worker, its precache and the manifest link stay relative (e2e smoke 'built asset URLs stay relative' still green). The favicon moved to public/favicon.ico so the manifest can name it without hashing. Update flow: src/components/ui/UpdateBanner.tsx calls useRegisterSW from virtual:pwa-register/solid and shows a non-blocking role=status banner (Messages updateAvailable/updateReload, zh + ja) when a worker is waiting; the button messageSkipWaiting()s and reloads. A long-lived tab re-checks on visibilitychange and hourly by fetching sw.js with no-store before registration.update(). tsconfig picks up the virtual module types through src/pwa.d.ts (reference types vite-plugin-pwa/solid); workbox-window is a direct devDependency because rolldown cannot resolve it from the virtual module id. e2e/offline.spec.ts: after serviceWorker.ready + reload the page is controlled, then context.setOffline(true) + reload still renders the shell, scores 1300 with keyboard-typed tiles plus riichi/situation clicks, and renders the game page; disabling the plugin makes both tests fail, so the coverage is real. The waiting-banner path was verified by appending bytes to dist/sw.js and dispatching visibilitychange: banner appeared, the reload applied the new worker.