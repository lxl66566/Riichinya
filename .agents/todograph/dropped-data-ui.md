---
id: dropped-data-ui
description: Expose preserved invalid sessions from the dropped backup
status: open
priority: 3
type: task
tags: [storage, settings]
created_at: 2026-12-05T17:14:19.1261513Z
updated_at: 2026-12-05T20:24:22.8230906Z
---
`dropInvalidSessions` writes the rejected payload to `mahjong-calc:sessions-dropped:v1`, but there is no UI to inspect, export or restore it.

Next slice: show a read-only notice on the settings page with a download button and confirm-before-restore, or document the key in the README and keep it out of the UI.
2026-12-05 review: the backup only covers sessions that pass `sessionsSchema` but fail `sessionIssues`. When the stored payload fails the schema itself, `loadStored` returns `[]` and the next store mutation overwrites the key with no copy under `sessions-dropped` — every session is destroyed. Copy the raw payload to the dropped key before overwriting, or salvage per-session. The body above also still names the old `mahjong-calc:` prefix; current keys use `riichinya:`.

2026-12 review: the dropped key is a single slot. Each load overwrites the previous backup, including the raw payload `backupRejectedPayload` saved earlier in the same run, so only the newest dropped data survives. Any restore UI must warn that older runs are gone; rotation was deliberately left out.