---
id: quick-hand-dialog-multi-ron
description: Quick hand dialog cannot record a multi-winner ron; add a second winner with its own fu/han and reuse the multi-ron batch helpers
status: open
priority: 2
type: task
tags: [game, calculator]
created_at: 2027-01-01T16:06:54.7905524Z
updated_at: 2027-01-01T16:06:54.7905524Z
---
The game page quick hand dialog records one winner per hand, so a discard with several winners needs sequential writes that advance the round more than once. The calculator flow landed the building blocks in src/pages/calculator/apply/multi-ron.ts (winnersNearestFirst, plain-receipt side entries, advanceRoundForWinners, one atomic write with one round patch); extend the quick dialog with N winner rows and a multi-entry draft, and give GamePage a batch addEntries handler.