---
id: dialog-scroll-lock-ios
description: Verify Dialog root overflow scroll lock on real iOS Safari
status: open
priority: 2
type: task
tags: [ui, mobile]
created_at: 2026-12-20T17:01:54.9615466Z
updated_at: 2026-12-20T17:01:54.9615466Z
---
Dialog now locks document.documentElement overflow (with body padding compensation) while any dialog is open. Desktop and engines that honor root overflow work, but iOS Safari can still scroll the page behind the top layer in some versions.

Next slice: verify on a real iOS Safari device with single and stacked dialogs, rotation and scrollbar widths; if the background still scrolls, lock the body position or add a body:has(dialog[open]) / touchmove guard.