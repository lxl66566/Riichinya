---
id: number-stepper-direct-input
description: Consider direct numeric entry in NumberStepper if long-press proves insufficient on desktop
status: open
priority: 3
type: task
tags: [ui, calculator]
created_at: 2026-12-20T17:01:54.8817122Z
updated_at: 2026-12-20T17:01:54.8817122Z
---
NumberStepper has hold-to-repeat with aria-live, so reaching distant values no longer needs one click per unit. On desktop, setting honba or riichi sticks to larger values still means holding a button.

Next slice: evaluate a direct input mode that clamps to min/max on commit while keeping the step buttons and keyboard stepping; implement only if long-press proves slow in practice.