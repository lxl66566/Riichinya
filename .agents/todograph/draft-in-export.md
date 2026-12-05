---
id: draft-in-export
description: Decide and implement whether the calculator draft is exported
status: open
priority: 3
type: task
tags: [storage]
created_at: 2026-12-05T17:14:22.0716622Z
updated_at: 2026-12-05T17:14:22.0716622Z
---
The calculator draft is persisted under its own key but is not part of `exportAll`, so a backup does not restore the in-progress hand. Conversely the draft is not cleared by 清空数据 (being fixed separately).

Next slice: decide whether the draft belongs in the backup (versioned schema) or is intentionally excluded; document the decision in the README data section and add the corresponding import/export test.