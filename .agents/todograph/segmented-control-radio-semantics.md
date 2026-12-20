---
id: segmented-control-radio-semantics
description: Convert SegmentedControl to radiogroup/radio semantics and update e2e expectations
status: open
priority: 3
type: task
tags: [ui, a11y]
created_at: 2026-12-20T17:01:54.8945694Z
updated_at: 2026-12-20T17:01:54.8945694Z
---
SegmentedControl uses role="group" with aria-pressed buttons and roving tabindex plus arrow selection. A radiogroup with role="radiogroup" and role="radio"/aria-checked states single-choice semantics more directly for assistive tech.

Next slice: convert the roles and checked attribute, then update e2e selectors and assertions that target the group/aria-pressed buttons (situation panel, settings rule, game dialogs).