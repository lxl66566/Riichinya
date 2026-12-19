---
id: situation-flags-impossible-ui
description: Disable situation options the current hand makes impossible (riichi on an open hand, ippatsu with kita), matching ippatsu without riichi
status: done
priority: 2
type: task
tags: [calculator, ui]
created_at: 2026-12-19T19:09:06.5510971Z
updated_at: 2026-12-19T19:23:07.9469315Z
done_at: 2026-12-19T19:23:07.9469315Z
---
The situation panel now hides ippatsu until riichi is declared, but other flags still stay clickable on impossible states: riichi/double riichi on an open hand fails only as a validation error, and ippatsu with kita > 0 fails with ippatsu-kita-conflict. Move these checks into \situationOptionStates\ with hints and clear conflicting flags in \econcile\.