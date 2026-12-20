---
id: language-switch-mobile
description: Expose the language switch in the mobile shell; the header is hidden below 720px
status: open
priority: 2
type: task
tags: [i18n]
created_at: 2026-12-05T18:11:12.6552541Z
updated_at: 2026-12-20T17:01:31.4073059Z
---
## Current state
The switch renders in the desktop header and on the settings page. The header is hidden below 720px, so phones reach it through 设置 only.

## Next slice
Add a compact switch to the mobile tab bar or the calculator toolbar.
2026-12-06: the tab-bar switch (second compact row) was removed on owner request — it looked bad and bloated the bar to 104px. Mobile is back to a single 60px route row with no language entry; reopening for a better design if wanted.

2026-12-21: desktop LanguageSwitch now uses menu semantics (aria-haspopup, role=menu/menuitemradio) with focus management (focus the current option on open, return focus to the trigger on choose/Escape/Tab), and the duplicate desktop settings language section is hidden at >=720px. The mobile shell still has no language entry outside 设置.