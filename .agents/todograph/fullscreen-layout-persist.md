---
id: fullscreen-layout-persist
description: Persist fullscreen rotation and empty-seat slot per session so the table layout survives reopening
status: open
priority: 3
type: task
tags: [ui, game]
created_at: 2027-01-01T18:17:35.253951Z
updated_at: 2027-01-01T18:17:35.253951Z
---
The fullscreen table resets rotation and the sanma empty-seat slot to defaults on every open, while the physical seating never changes. Store both values per session (e.g. alongside dealer/round state) and restore them when the overlay opens.