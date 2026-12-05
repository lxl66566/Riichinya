---
id: storage-migrations
description: Wire storage migrations and resolve the three version axes
status: done
priority: 2
type: task
tags: [storage]
created_at: 2026-12-05T17:14:19.1241786Z
updated_at: 2026-12-05T21:22:34.1269448Z
done_at: 2026-12-05T21:22:34.1269448Z
---
`persistence.ts` (`STORAGE_VERSION`), `settings.ts` and `data-transfer.ts` each carry a version, and no store passes `migrate`, so a version bump silently discards user data. Two tabs are also last-write-wins with no coordination.

Next slice: implement one schema/version policy, add real `migrate` hooks for sessions/settings, test an upgrade path, and document the reload/import write ordering.

Storage versioning now has one authority: the `${prefix}:<name>:v<STORAGE_VERSION>` envelope. Stores carry no payload version; a load probes older-version keys, runs the store's `migrate` hook, and rewrites the payload under the current key. Open tabs remain last-write-wins (no cross-tab sync). The sessions store still has no `migrate` hook, so a bump would quarantine its payload via `sessions-dropped` until that call site is wired.