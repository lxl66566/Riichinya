---
id: update-banner-manual-check
description: "Manually verify the update flow against a real deploy: two open tabs, offline recovery, and reload paths the e2e cannot reach"
status: open
priority: 3
type: task
tags: [pwa, test]
created_at: 2026-12-20T17:01:54.9073132Z
updated_at: 2026-12-31T18:09:55.7353816Z
---
Offline reload is covered by e2e/offline.spec.ts, but the UpdateBanner flow has no automated coverage: a waiting worker, clicking reload, the fallback reload timer, clearing a stale prompt without a waiting worker, and the hourly/visibility/online update checks depend on browser worker activation timing.

Next slice: write a manual verification checklist (deploy a changed build with an old tab open, confirm the banner appears via the periodic/visibility/online checks, click reload and confirm the new build loads, repeat across two tabs and after offline recovery) and record any behavior gaps found in UpdateBanner.
2026-12-21: e2e/update.spec.ts now covers the core flow automatically: banner appearance from both the waiting worker (sw.js rewrite) and the wedged path (version.json id rewrite), the skipWaiting reload, and the unregister escape hatch (asserted via controller null after reload). Still manual: an actual two-build deploy with two tabs open, offline recovery, and the 4s fallback timer firing when activation never reports control.