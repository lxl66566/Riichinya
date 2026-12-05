---
id: review-cleanup
description: Consolidate tier tables and remove dead code found in the full review
status: done
priority: 3
type: task
tags: [cleanup, scoring]
created_at: 2026-12-05T19:42:42.0905622Z
updated_at: 2026-12-05T20:26:00.1770332Z
done_at: 2026-12-05T20:26:00.1770332Z
---
- rules.ts: `basicPointsFor` and `limitFor` duplicate the whole tier ladder (13/11/8/6/5, kiriage, mangan cutoff); derive `limitFor` from the same tier table. `limitMultiplier` and `yakumanLimit` also mirror one mapping in two directions.
- Tier boundaries are restated in score-table.ts `TIER_ROWS` and result/limit.ts `limitTone` (magic 16000/8000/6000/4000/3000/2000); at least limitTone should import the named constants.
- Dead code: rules.ts:18 references a nonexistent "rules-spec §1"; `previousSeat` `?? seat` fallback (scoring.ts:243) is unreachable; `replaceEntries` (sessions.ts:158,279,361) has no caller and its comment claims undo/import flows that do not exist; TilePalette.tsx:87 renders `'字'` in both locale branches; `navigate`/`routeItem` in router.ts are unused.
- ResultCard shows ordinary yaku inside a yakuman hand's `han` (kokushi+riichi reads 14) while 雀魂 displays just 役満; labels.ts:92 hardcodes `翻` for ja copy that uses `飜` elsewhere.
