---
id: dropped-data-ui
description: Expose preserved invalid sessions from the dropped backup
status: open
priority: 3
type: task
tags: [storage, settings]
created_at: 2026-12-05T17:14:19.1261513Z
updated_at: 2026-12-05T17:14:19.1261513Z
---
`dropInvalidSessions` writes the rejected payload to `mahjong-calc:sessions-dropped:v1`, but there is no UI to inspect, export or restore it.

Next slice: show a read-only notice on the settings page with a download button and confirm-before-restore, or document the key in the README and keep it out of the UI.