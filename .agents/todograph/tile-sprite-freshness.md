---
id: tile-sprite-freshness
description: Check tile-sprite.svg matches src/assets/tiles/*.svg and verify img view fragments across browsers
status: open
priority: 2
type: task
tags: [tiles, test]
created_at: 2026-12-20T17:01:45.93311Z
updated_at: 2026-12-20T17:01:45.93311Z
---
scripts/tile-sprite.mjs builds src/assets/tile-sprite.svg from the face files in src/assets/tiles, and tile-images.test.ts only asserts that tile-images.ts names views present in the committed sprite. A face refreshed by scripts/fetch-tiles.mjs or a hand edit can leave the sprite stale without failing tests. TileView renders <img src="tile-sprite.svg#tile-X">, which depends on SVG <view> fragments being honored inside an image.

Next slice: add a check or test that rebuilding the sprite from src/assets/tiles equals the committed file (or compares each face cell), then manually verify the view fragments in Chromium, Firefox and Safari and add a fallback if any browser ignores them.