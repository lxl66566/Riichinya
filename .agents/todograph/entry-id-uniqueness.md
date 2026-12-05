---
id: entry-id-uniqueness
description: Reject duplicate entry/session ids so deleteEntry cannot remove several rows at once
status: done
priority: 1
type: task
tags: [storage, bug]
created_at: 2026-12-05T19:42:41.8550013Z
updated_at: 2026-12-05T19:52:19.7120407Z
done_at: 2026-12-05T19:52:19.7120407Z
---
`sessionIssues` checks duplicate player ids but not duplicate entry or session ids, so a hand-edited import can carry them. Then `deleteEntry` filters by id and removes every copy at once, `updateEntry` patches only the first, and `potBefore` skips all same-id entries, corrupting pot replay.

Fix: add entry-id and session-id uniqueness to `sessionIssues` so such files are rejected at import and quarantined at load; optionally use `v.safeInteger` for point/delta fields (`JSON.stringify(Infinity)` writes null and breaks the next load).
