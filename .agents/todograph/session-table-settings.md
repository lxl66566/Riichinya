---
id: session-table-settings
description: Edit session rule, start/return score and uma after creation
status: done
priority: 2
type: task
tags: [game]
created_at: 2026-12-05T17:14:19.1251876Z
updated_at: 2026-12-05T21:35:49.3827601Z
done_at: 2026-12-05T21:35:49.3827601Z
---
`SessionsStore` only set rule/startScore/returnScore/uma at creation; `updateSessionTable(sessionId, patch)` now corrects them on a stored table and keeps the log.

Contract: omitted patch fields stay as stored; `uma.length` must equal `RULE_PLAYER_COUNT[rule]` (`umaCount` failure); the candidate session passes `sessionsSchema` and `sessionIssues`. A rule switch with entries requires `players.length === RULE_PLAYER_COUNT[newRule]` and every delta to reference a seat of that rule, otherwise `ruleSeats` and the dialog shows the rejection copy; an empty table switches freely and drops the seats the new rule does not deal in. The settlement drift stays advisory, like at creation.

The game page opens the dialog from the session card (sliders icon with `tableSettingsTitle` as its name), prefilled with the stored values, the rule presets on switch, and the same `settlementDrift` live hint as the create dialog (`tableSettlementEditWarning`).

Covered by src/store/sessions.test.ts and e2e/game.spec.ts (fixing a wrong uma on a seeded table with a draw entry, asserting the projection, then a refused 四麻 → 三麻 switch).