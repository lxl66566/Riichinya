---
id: apply-hand-dialog-split
description: Optionally split ApplyHandDialog into form sections; low priority after the P1-2 fix
status: open
priority: 3
type: task
tags: [calculator, cleanup]
created_at: 2026-12-20T17:01:54.9204447Z
updated_at: 2026-12-20T17:01:54.9204447Z
---
ApplyHandDialog.tsx is about 550 lines mixing DOM positioning, pot/declarer derivation, preview and form rendering. Splitting the pot/declarer section and the confirmation actions into child components would reduce coupling and keep the now-fixed pot preview memo easier to maintain.

Next slice: optional cleanup, low priority now that the P1-2 preview bug is fixed.