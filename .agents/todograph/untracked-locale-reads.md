---
id: untracked-locale-reads
description: Locale reads inside For item bodies go stale after a language switch
status: done
priority: 2
type: task
tags: [ui, solid, bug]
created_at: 2026-12-05T19:42:41.9122162Z
updated_at: 2026-12-05T19:52:19.712523Z
done_at: 2026-12-05T19:52:19.712523Z
---
Solid runs `For` item bodies once per item in an untracked root, so `locale()` read as a plain statement never registers: YakuList.tsx:32 (`const badge = yakuBadge(hit, locale())`) and ApplyHandDialog.tsx:206,231 (`sessionOptionText(..., locale())`, `seatLabel(item.seat, locale())`) keep yaku names and option labels in the previous language after a switch. The neighboring `doraChips(..., locale())` calls in the `each` expression are tracked and stay correct.

Fix: compute inside a JSX expression (wrap the lookup in a function called from the markup) or key the `For` over memoized pre-localized rows.
