---
id: session-table-settings
description: Edit session rule, start/return score and uma after creation
status: open
priority: 2
type: task
tags: [game]
created_at: 2026-12-05T17:14:19.1251876Z
updated_at: 2026-12-05T17:14:19.1251876Z
---
`SessionsStore` only sets rule/startScore/returnScore/uma at creation; a wrong preset cannot be corrected without rebuilding the table and losing the log.

Next slice: add `updateSessionTable` to the store with validation (`uma.length === RULE_PLAYER_COUNT[rule]`), a dialog on the game page, and coverage for switching 四麻/三麻 on a table with entries (reject when deltas/player count no longer fit).