---
id: riichi-open-hand-validation
description: Reject riichi/double-riichi/ippatsu flags on an open hand instead of dropping them
status: done
priority: 2
type: task
tags: [scoring, validation]
created_at: 2026-12-05T19:42:42.0305807Z
updated_at: 2026-12-05T19:52:19.7134923Z
done_at: 2026-12-05T19:52:19.7134923Z
---
`validateHandInput` has no `riichi-needs-closed-hand` check, and the library silently drops riichi/double-riichi/ippatsu on an open hand. The UI does not block it either (SituationPanel only disables riichi for tenhou/chiihou), so a user entering riichi plus a pon gets a scored open hand with the flag ignored, violating validateFlags' own contract of rejecting impossible combinations.

Fix: fail with an error (mirror of `ura-needs-riichi`), or a warning if a house rule keeps open riichi legal. Related smaller gaps: houtei+chankan can coexist, and `uraIndicators` is not bounded by `doraIndicators`.
