---
id: offline-support
description: Make the app fully usable offline via a service worker precaching the build
status: open
priority: 2
type: task
tags: [pwa, offline]
created_at: 2026-12-05T20:17:27.338942Z
updated_at: 2026-12-05T20:17:27.338942Z
---
The app is a pure-frontend SolidJS build already stored entirely in the browser; make it work with no network at all.

Next slice: add a service worker (or PWA manifest) that precaches the built assets (hashed filenames, so cache-first works naturally with a Vite `base: './'` build), handle cache invalidation on new deploys (SWR or version-keyed cleanup), and add an offline-capable check to e2e. Keep the GitHub Pages deploy without 404 rewrites; verify an offline reload shows a functional calculator and game page.
