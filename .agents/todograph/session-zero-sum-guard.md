---
id: session-zero-sum-guard
description: 返点/马点的取值可让全场结算不零和，新建对局与桌参数编辑需要校验或提示
status: done
priority: 2
type: task
tags: [game]
created_at: 2026-12-05T20:40:57.1512943Z
updated_at: 2026-12-05T21:22:34.1274174Z
done_at: 2026-12-05T21:22:34.1274174Z
---
`computeStandings` returns `total - returnScore + uma`, so a table settles to zero only when `returnScore * players + 1000 * sum(uma) === startScore * players`. The create dialog accepts any positive 返点 and any 马点, so a mistyped preset silently makes the table pay out or take in points.

Next slice: check the table sum in the create flow (and in the planned table editor of `session-table-settings`) and either reject or hint; `Session.uma` sums are unvalidated for the same reason.
## Landed (create dialog)

- `settlementDrift(table: TableBalance)` in `src/store/sessions.ts` is the shared pure check: `(startScore - returnScore) * playerCount + 1000 * sum(uma[0..playerCount])`, i.e. the sum of the settled finals. Positive drift means the table creates points, negative means it destroys them. `TableBalance` mirrors the `Session` fields the settlement uses, so a stored session supplies `players.length` as `playerCount`. Note: the ticket formula put the uma term on the wrong side; with `computeStandings`'s `total - returnScore + uma` the sum of finals is `n * (start - return) + 1000 * sum(uma)`.
- `parseSettlementFields(fields, playerCount)` in `src/pages/game/session-form.ts` parses the score fields to a `TableBalance` and returns `undefined` while a field is not a whole number.
- `SessionCreateDialog` shows a live, non-blocking danger-colored hint (`tableSettlementWarning`, zh + ja) with the signed drift; it disappears when the values settle.

## Remaining

- The table editor of `session-table-settings` can reuse `settlementDrift` for its own hint; nothing else is needed there.
- The import path (`importAll` / `summarizeImport`) still accepts an unbalanced table without a word. `importAll` hard-rejects on `sessionsIssues`, and adding the balance there would lock a host out of a backup of their own uneven table, so it needs a warning slot in the import summary instead (files of another lane in this round).
- `sessionIssues` must stay free of this check: `dropInvalidSessions` runs it on every load and would quarantine every existing uneven table.
