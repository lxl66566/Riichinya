---
id: calculator-input-review-fixes
description: Fix draft dispose leak, stale tray selection, blur-only fields and stale interpretation index
status: done
priority: 2
type: task
tags: [ui, calculator]
created_at: 2026-12-05T19:42:41.9705822Z
updated_at: 2026-12-05T19:52:19.7129838Z
done_at: 2026-12-05T19:52:19.7129838Z
---
- Draft leak: `createHandInputDraft` (input-state.ts) drops `dispose()`, so each calculator visit leaks one `pagehide` listener plus a live signal graph; expose and call it from `onCleanup` in CalculatorPage.
- Stale tray selection: keyboard `Delete`/Backspace via useHandShortcuts mutates the hand without clearing `selection` (HandArea.tsx), so the action bar stays visible with indexes that no longer match the tray and later meld/remove actions target wrong tiles.
- Live preview lag: `PointsField`/`TextField` (game/Fields.tsx) bind `onChange`, which is the native change event in Solid and fires on blur, so in-dialog previews (QuickHandDialog, EntryDialog sums, submit `disabled`) only update after the field loses focus; use `onInput`.
- `selected` interpretation index (ResultPanel.tsx) is never reset when the interpretation count changes, silently jumping back to a stale index.
