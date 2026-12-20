---
id: legacy-yakuman-multiplier
description: Preserve legacy >4x yakuman calculator payouts with an optional multiplier field in hand detail
status: open
priority: 3
type: task
tags: [core, scoring]
created_at: 2026-12-20T17:01:54.9335881Z
updated_at: 2026-12-20T17:01:54.9335881Z
---
basicPointsFor and limitFor cap yakuman stacks at quadruple (MAX_YAKUMAN_MULTIPLIER = 4), and CalculatorHandDetail stores only limit/han/fu. Older calculator records that paid for five or more stacked yakuman recompute at quadruple when edited in the quick-hand dialog or re-derived from storedHandDeltas.

Next slice: add an optional yakuman multiplier number field to CalculatorHandDetail, handRecordDetail and storedHandDeltas (absent in old data and imports) so legacy payouts survive edits without widening the limit tier table.