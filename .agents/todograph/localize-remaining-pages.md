---
id: localize-remaining-pages
description: Localize the game, reference and settings pages so the 中文/日本語 switch covers the whole app
status: done
priority: 1
type: task
tags: [i18n]
created_at: 2026-12-05T18:11:12.5938012Z
updated_at: 2026-12-05T20:04:43.9863292Z
done_at: 2026-12-05T20:04:43.9863292Z
---
## Current state
The i18n infrastructure lives in src/i18n (Messages interface, zh/ja catalogs, terms, validation catalogs). The shell nav and the whole calculator page follow the switch; the settings page only exposes the switch itself. Game, reference and settings copy is still Chinese-only, and stored audit labels stay Chinese on purpose.

## Next slice
Move the game page, settings page and reference chrome into the catalogs, keeping stored entry labels language-neutral.