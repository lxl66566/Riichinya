---
id: apply-import-partial-flush
description: applyImport flushes three stores independently; a storage failure mid-apply leaves sessions applied without rollback
status: open
priority: 2
type: task
tags: [storage, settings]
created_at: 2026-12-20T17:01:45.9460013Z
updated_at: 2026-12-20T17:01:45.9460013Z
---
applyImport calls replaceSessions, replaceSettings and replaceDraft in order. Sessions and settings each schedule their own debounced write through createPersistentSignal, while the draft writes synchronously; a quota or storage failure on a later store leaves the earlier stores applied in memory and pending, with no rollback, and SettingsPage only reports the draft failure.

Next slice: make the import atomic at the storage boundary: flush every store and check the result, roll back all three when any write is rejected, and report which store failed.