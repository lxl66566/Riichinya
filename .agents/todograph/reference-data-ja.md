---
id: reference-data-ja
description: "Localize the reference data tables: FU_SECTIONS notes, yaku descriptions and stacking stay Chinese in 日本語 mode"
status: open
priority: 3
type: task
tags: [i18n]
created_at: 2026-12-05T20:04:47.006765Z
updated_at: 2026-12-05T20:04:47.006765Z
---
## Current state
The reference page chrome is fully localized through `messagesFor`, but its data tables still render Chinese-only copy from the frozen core catalog: `FU_SECTIONS` labels and `note` fields, `YakuMeta.description` and `YakuRow.stacking`. A 日本語 user sees the page structure in Japanese and the table contents in Chinese.

## Next slice
Add ja counterparts to the fu table and yaku catalog metadata (or a locale overlay in `src/i18n`) so the reference tables follow the switch. Keep the zh bytes unchanged because the e2e suite pins them.