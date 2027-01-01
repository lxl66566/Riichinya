---
id: quick-hand-dialog-double-ron
description: Quick hand dialog cannot record a double ron; reuse the double-ron batch helpers to add a second winner with its own fu/han and one round advance
status: cancelled
priority: 2
type: task
tags: [game, calculator]
created_at: 2027-01-01T15:56:12.0212648Z
updated_at: 2027-01-01T16:06:49.1215219Z
---
The game page quick hand dialog records one winner per hand, so a double ron needs two sequential writes that advance the round twice. The calculator flow already landed the building blocks in src/pages/calculator/apply/double-ron.ts (winnersNearestFirst, plain-receipt side entries, advanceRoundForWinners); extend the quick dialog with a second winner row and a two-entry draft, and give GamePage a batch addEntries handler.

Cancelled: superseded by quick-hand-dialog-multi-ron after the feature was generalized from double ron to N winners.