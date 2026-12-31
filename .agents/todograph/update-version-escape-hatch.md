---
id: update-version-escape-hatch
description: Surface the build id and add a version.json check with an unregister escape hatch for a wedged service worker
status: done
priority: 2
type: task
tags: [pwa, update]
created_at: 2026-12-31T17:50:09.3240509Z
updated_at: 2026-12-31T17:58:58.9801573Z
done_at: 2026-12-31T17:58:58.9801573Z
---
Prompt-mode updates can strand a tab on an old build when the browser's worker machinery misbehaves (buggy Edge Canary, dropped waiting worker): the page has no way to notice it is stale, because nothing tells it its own build id.

Current state: UpdateBanner polls hourly/on visibility/online via fetch(sw.js, no-store) + registration.update(), and the 4s fallback reload covers an activation that never reports control. Without worker support the app is a plain network site (never stale, just no offline). The unrecoverable case is a working-but-never-updating worker.

Next slice: inject a build id at build time (define or generated module), show it in Settings, and emit version.json with the id. Poll version.json with cache:no-store (non-precached URLs fall through workbox routing to network, so the check works while the worker wedges). When the ids diverge past a deadline with no needRefresh, offer a strong-update action: registration.unregister() + caches cleanup + reload. Optionally keep selfDestroying as an emergency kill-switch release.
Implemented 2026-12-21: vite.config.ts injects __BUILD_ID__ (git short hash, timestamp fallback) and emits a non-precached ersion.json via a generateBundle plugin. UpdateBanner compares ids on the hourly/visibility/online checks, sets needRefresh without a waiting worker, and the reload drops the registration (unregister + reload, online only, no install in flight) when the server serves a foreign build the worker cannot deliver. Settings shows the build id. Static checks and a production build verify the artifacts; no live deploy or e2e run.