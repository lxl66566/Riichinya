---
id: update-banner-manual-check
description: Add a manual verification checklist for the service worker update banner and reload path
status: open
priority: 3
type: task
tags: [pwa, test]
created_at: 2026-12-20T17:01:54.9073132Z
updated_at: 2026-12-20T17:01:54.9073132Z
---
Offline reload is covered by e2e/offline.spec.ts, but the UpdateBanner flow has no automated coverage: a waiting worker, clicking reload, the fallback reload timer, clearing a stale prompt without a waiting worker, and the hourly/visibility/online update checks depend on browser worker activation timing.

Next slice: write a manual verification checklist (deploy a changed build with an old tab open, confirm the banner appears via the periodic/visibility/online checks, click reload and confirm the new build loads, repeat across two tabs and after offline recovery) and record any behavior gaps found in UpdateBanner.