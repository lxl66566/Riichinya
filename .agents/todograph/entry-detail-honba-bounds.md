---
id: entry-detail-honba-bounds
description: Bound QuickHandDetail/CalculatorHandDetail/QuickDrawDetail honba by MAX_HONBA when editing existing records
status: open
priority: 2
type: task
tags: [game, validation]
created_at: 2026-12-20T17:01:45.9590624Z
updated_at: 2027-01-01T18:38:20.0008005Z
---
Session honba is clamped to MAX_HONBA (99) on load and on round updates, but the entry detail schema accepts any integer for honba. QuickHandDialog only rejects negative honba (no upper bound) and editing a stored calculator or quick hand can save honba above MAX_HONBA, which the store accepts even though session state cannot represent it.

Next slice: validate detail.honba against MAX_HONBA in the quick-hand preview, the store entry checks and the load transform (clamp on load like session honba), and apply the same bound in the calculator record detail.