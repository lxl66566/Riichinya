---
id: component-split
description: Split oversized calculator input and reference modules
status: open
priority: 3
type: task
tags: [refactor]
created_at: 2026-12-05T17:14:22.0734837Z
updated_at: 2026-12-05T17:14:22.0734837Z
---
`HandInputPanel.tsx` (~430 lines) mixes rule switching, pick mode, shortcuts and layout; `ReferencePage.tsx` (~476 lines) hosts three panels plus duplicated helpers; `src/pages/calculator/input/hand.ts` is ~920 lines.

Next slice: extract the rule-switch confirm, pick mode and dora panel from HandInputPanel, split the reference panels into one component each, and group `hand.ts` by concern with no behavior change. Keep tests green between moves.