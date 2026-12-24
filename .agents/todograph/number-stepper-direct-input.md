---
id: number-stepper-direct-input
description: Consider direct numeric entry in NumberStepper if long-press proves insufficient on desktop
status: done
priority: 3
type: task
tags: [ui, calculator]
created_at: 2026-12-20T17:01:54.8817122Z
updated_at: 2026-12-24T03:10:00.0000000Z
done_at: 2026-12-24T03:10:00.0000000Z
---
NumberStepper has hold-to-repeat with aria-live, so reaching distant values no longer needs one click per unit. On desktop, setting honba or riichi sticks to larger values still means holding a button.

2026-12-24: landed. The value button opens an input with the current number selected; Enter or blur commits an integer clamped to the bounds, Escape restores focus to the value button.