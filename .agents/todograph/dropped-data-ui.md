---
id: dropped-data-ui
description: Expose and restore the quarantined sessions from the settings page
status: done
priority: 3
type: task
tags: [storage, settings]
created_at: 2026-12-05T17:14:19.1261513Z
updated_at: 2026-12-05T21:32:06.3215232Z
done_at: 2026-12-05T21:32:06.3215232Z
---
The settings page shows the `riichinya:sessions-dropped:vN` slot when it holds anything: the storage key, how many sessions it holds, a download of the verbatim raw text and, when the payload parses into a session list, a confirm-gated restore. The reader (`pages/settings/dropped-sessions.ts`) accepts both shapes the slot stores (raw envelope copy and the plain list), keeps the raw text when it does not parse, and disables the restore. Restore merges the sessions that still pass validation into the active list and rewrites the slot with the rejected ones, so a corrupt session never blocks the recoverable ones; the dialog warns that the slot keeps a single generation. zh/ja copy lives under the `data*` keys, unit tests cover reading, splitting and rewriting, and the e2e spec seeds both a parseable and a corrupt slot. 清空所有数据 already wipes every version of the slot through `clearAuxiliaryStorage`.