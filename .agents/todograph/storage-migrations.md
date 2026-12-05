---
id: storage-migrations
description: Wire storage migrations and resolve the three version axes
status: open
priority: 2
type: task
tags: [storage]
created_at: 2026-12-05T17:14:19.1241786Z
updated_at: 2026-12-05T17:14:19.1241786Z
---
`persistence.ts` (`STORAGE_VERSION`), `settings.ts` and `data-transfer.ts` each carry a version, and no store passes `migrate`, so a version bump silently discards user data. Two tabs are also last-write-wins with no coordination.

Next slice: implement one schema/version policy, add real `migrate` hooks for sessions/settings, test an upgrade path, and document the reload/import write ordering.