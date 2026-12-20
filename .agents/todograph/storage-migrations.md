---
id: storage-migrations
description: Wire storage migrations and resolve the three version axes
status: done
priority: 2
type: task
tags: [storage]
created_at: 2026-12-05T17:14:19.1241786Z
updated_at: 2026-12-20T17:01:34.3567737Z
done_at: 2026-12-05T21:22:34.1269448Z
---
`persistence.ts` (`STORAGE_VERSION`), `settings.ts` and `data-transfer.ts` each carry a version, and no store passes `migrate`, so a version bump silently discards user data. Two tabs are also last-write-wins with no coordination.

Next slice: implement one schema/version policy, add real `migrate` hooks for sessions/settings, test an upgrade path, and document the reload/import write ordering.

Storage versioning now has one authority: the `${prefix}:<name>:v<STORAGE_VERSION>` envelope. Stores carry no payload version; a load probes older-version keys, runs the store's `migrate` hook, and rewrites the payload under the current key.

2026-12-21: the pass-through migration hooks (P3-6) are wired for all three stores: `migrateSettings` and `migrateHandDraft` return older payloads unchanged, `migrateSessions` passes `fromVersion >= 1`, and `readDraft` reuses the calculator draft loader (P3-13). A future schema change adds its conversion branch to the matching `migrate` function. Cross-tab coordination is partly covered by `createPersistentSignal` storage-event sync; remaining merge and deletion gaps are tracked in `cross-tab-merge-deletions`.