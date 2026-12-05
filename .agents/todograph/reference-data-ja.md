---
id: reference-data-ja
description: "Localize the reference data tables: FU_SECTIONS notes, yaku descriptions and stacking stay Chinese in 日本語 mode"
status: done
priority: 3
type: task
tags: [i18n]
created_at: 2026-12-05T20:04:47.006765Z
updated_at: 2026-12-05T21:39:08.2489146Z
done_at: 2026-12-05T21:39:08.2489146Z
---
## Current state
The reference page chrome is fully localized through `messagesFor`, but its data tables still render Chinese-only copy from the frozen core catalog: `FU_SECTIONS` labels and `note` fields, `YakuMeta.description` and `YakuRow.stacking`. A 日本語 user sees the page structure in Japanese and the table contents in Chinese.

## Next slice
Add ja counterparts to the fu table and yaku catalog metadata (or a locale overlay in `src/i18n`) so the reference tables follow the switch. Keep the zh bytes unchanged because the e2e suite pins them.

## Overlay
`src/i18n/reference-ja.ts` keys Japanese copy by catalog ids (`FuSectionId`, `FuReason`, `YakuName`) and by the zh label of the rows that carry no id (`FU_NOTES`, variant yaku). Every lookup falls back to the zh copy, so `src/core` stays frozen and the zh output is unchanged. The reference panels render through these lookups and the 役一覧 filter matches both zh and ja copy. `src/i18n/reference-ja.test.ts` fails when a row has no ja entry; `e2e/reference.spec.ts` covers the live switch in "data tables follow the language switch".