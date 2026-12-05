---
id: session-zero-sum-guard
description: 返点/马点的取值可让全场结算不零和，新建对局与桌参数编辑需要校验或提示
status: open
priority: 2
type: task
tags: [game]
created_at: 2026-12-05T20:40:57.1512943Z
updated_at: 2026-12-05T20:40:57.1512943Z
---
`computeStandings` returns `total - returnScore + uma`, so a table settles to zero only when `returnScore * players + 1000 * sum(uma) === startScore * players`. The create dialog accepts any positive 返点 and any 马点, so a mistyped preset silently makes the table pay out or take in points.

Next slice: check the table sum in the create flow (and in the planned table editor of `session-table-settings`) and either reject or hint; `Session.uma` sums are unvalidated for the same reason.