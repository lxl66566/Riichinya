---
id: fullscreen-wake-lock
description: Keep the screen awake while the fullscreen score table is open
status: done
priority: 3
type: task
tags: [ui, game]
created_at: 2026-12-25T03:26:57.8335883Z
updated_at: 2026-12-25T03:26:57.8335883Z
---
The fullscreen score table targets a shared table screen. A Screen Wake Lock would stop the device from sleeping mid-session; request it when the overlay opens, release it on close, and fall back silently where the API is unavailable.