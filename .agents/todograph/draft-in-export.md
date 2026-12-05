---
id: draft-in-export
description: Include the calculator draft in the JSON backup
status: done
priority: 3
type: task
tags: [storage]
created_at: 2026-12-05T17:14:22.0716622Z
updated_at: 2026-12-05T21:32:06.3186566Z
done_at: 2026-12-05T21:32:06.3186566Z
---
The calculator draft is part of the backup. `exportAll` reads it from `riichinya:calculator-draft:v1` through `readDraft` (reusing the draft store's exported `draftSchema`) and writes an optional `draft` section; `importAll` validates the core file first and the draft section on its own, so a missing draft imports as `none` and a corrupt one as `skipped` while settings and sessions still load. `writeDraft` restores it on confirm, `summarizeImport` carries the outcome, and the settings page appends it to the import status. README documents the file shape and the key layout; data-transfer unit tests cover the roundtrip, a missing draft and a corrupt draft, and the e2e export test asserts the serialized draft.