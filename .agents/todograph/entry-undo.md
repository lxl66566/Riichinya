---
id: entry-undo
description: Add undo for deleted scorekeeping entries
status: done
priority: 3
type: task
tags: [game, ux]
created_at: 2026-12-05T17:14:22.0726092Z
updated_at: 2026-12-05T21:35:49.380793Z
done_at: 2026-12-05T21:35:49.380793Z
---
Deleting a log entry asks for confirmation, but a mis-tap at the table still costs a re-entry; the game page now keeps the last deletion restorable for 10 s.

The page holds `deleted` (`{ entry, sessionId }`) and shows 撤销 in the log header of the session it came from. Only one level: another deletion replaces the target, and the window restarts each time (a `createEffect` read of the signal owns the `setTimeout` and clears it in `onCleanup`). Undo replays the entry through `store.addEntry` with its original id and `createdAt`, so `compareEntries` restores the position and the pot replay is identical to before the deletion. Copy: `undoAction` (撤销) plus `undoDeletedEntry(label)` as the accessible name.

Covered by e2e/game.spec.ts (a pot-taking hand and a riichi stick, both restored to the exact prior rows, plus the window expiring on its own) and e2e/mobile.spec.ts (card layout at 360px).