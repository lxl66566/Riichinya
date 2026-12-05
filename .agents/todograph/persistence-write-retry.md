---
id: persistence-write-retry
description: Retry and surface rejected storage writes instead of dropping the pending value
status: done
priority: 1
type: task
tags: [storage, bug]
created_at: 2026-12-05T19:42:34.7547023Z
updated_at: 2026-12-05T19:52:19.7115236Z
done_at: 2026-12-05T19:52:19.7115236Z
---
`flush` (persistence.ts) clears `pending` before `saveStored`; on quota rejection the in-memory signal keeps the new value, storage keeps the old one, nothing retries, and `warnOnce` suppresses the console trace after the first failure. A user with a full quota keeps scoring, reloads, and silently loses everything since the last successful write.

Fix: restore `pending` when the write fails and retry on the next `set`/`pagehide`/`flush`; expose a `lastWriteFailed` state the pages can banner; reset the `warnOnce` entry after a successful write.
