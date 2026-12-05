---
id: component-split
description: Split oversized calculator input and reference modules
status: done
priority: 3
type: task
tags: [refactor]
created_at: 2026-12-05T17:14:22.0734837Z
updated_at: 2026-12-05T21:39:08.2483492Z
done_at: 2026-12-05T21:39:08.2483492Z
---
`HandInputPanel.tsx` (~430 lines) mixes rule switching, pick mode, shortcuts and layout; `ReferencePage.tsx` (~476 lines) hosts three panels plus duplicated helpers; `src/pages/calculator/input/hand.ts` is ~920 lines.

Next slice: extract the rule-switch confirm, pick mode and dora panel from HandInputPanel, split the reference panels into one component each, and group `hand.ts` by concern with no behavior change. Keep tests green between moves.

## Reference half
`ReferencePage.tsx` is now only the sub-nav shell that owns `PanelId` and the panel visibility class, and `ScorePanel.tsx`, `FuPanel.tsx`, `YakuPanel.tsx`, `SanmaPanel.tsx` own one panel each with their local state (dealer/win method, filter query) and their row helpers. The panel class stays in `ReferencePage.tsx` because UnoCSS only extracts utilities from TSX modules. The calculator half is handled by another lane.Calculator half landed: HandInputPanel now renders RuleSwitchConfirm, DoraSection and the pick/selection action bar (extracted to HandSelectionBar, HandArea keeps the pick state and positioning anchor); hand.ts is removed and split into tiles.ts (tile values/tables), seats.ts (seat order and relations), melds.ts (meld shapes and meld mutations), hand-state.ts (HandState, capacities, winning marker, clear), hand-mutations.ts (append/remove/winning-tile moves), red-fives.ts (赤ドラ availability and toggles), tile-limits.ts (copy limits and dora/ura slots), situation.ts (patches, reconcile, switchRule). Tests moved to one file per module plus shared hand-fixtures.ts. The reference half is another lane's.