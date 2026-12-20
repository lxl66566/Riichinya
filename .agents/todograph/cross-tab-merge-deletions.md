---
id: cross-tab-merge-deletions
description: mergeSessions unions by id without deletion tombstones, so deleted items reappear; settings pending edits stay last-write-wins
status: open
priority: 2
type: task
tags: [storage, bug]
created_at: 2026-12-20T17:01:45.919904Z
updated_at: 2026-12-20T17:01:45.919904Z
---
createPersistentSignal now syncs through storage events and sessions pass mergeSessions, which unions sessions and entries by id with the local copy winning conflicts. There are no deletion tombstones, so an entry or session deleted in one tab comes back when another tab still holds it and flushes. Settings passes no merge hook, so pending local edits overwrite a remote change on the next flush.

Next slice: choose deletion handling for sessions (tombstones with a bounded lifetime, or a conflict/reload prompt when a merged copy would revive deleted ids) and decide a settings merge policy; keep the stored JSON compatible with single-tab behavior unchanged.