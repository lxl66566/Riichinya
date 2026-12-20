---
id: calculator-input-problem-details
description: Surface every calculator input problem next to the tray without shifting the palette
status: done
priority: 2
type: task
tags: [ui, calculator]
created_at: 2026-12-06T05:09:23.9628875Z
updated_at: 2026-12-20T17:01:31.383694Z
done_at: 2026-12-20T17:01:31.383694Z
---
The input card keeps one status row: the problems it shows are joined and truncated, and the result rail lists them in full. On mobile the rail sits below the whole input panel, so the hidden problems are far from the tray. Add a disclosure or popover anchored to the status row that lists every problem while the row keeps its height.
2026-12-21: landed. The input card status row now anchors a disclosure listing every problem without changing the row height, and the result rail renders the full problem list with no 6-item truncation.