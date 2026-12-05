---
id: entry-undo
description: Add undo for deleted scorekeeping entries
status: open
priority: 3
type: task
tags: [game, ux]
created_at: 2026-12-05T17:14:22.0726092Z
updated_at: 2026-12-05T17:14:22.0726092Z
---
Deleting a log entry asks for confirmation, but a mis-tap at the table still costs a re-entry. An undo affordance is cheaper than a modal.

Next slice: keep the last deleted entry in memory, show a short-lived 撤销 button near the log, and test the restore path (including a pot-taking hand).