---
id: kita-indicator-dora
description: Count extracted norths as indicator dora in sanma when west is flipped
status: done
priority: 1
type: task
tags: [scoring, sanma, bug]
created_at: 2026-12-05T19:42:34.6930148Z
updated_at: 2026-12-05T19:52:19.7110001Z
done_at: 2026-12-05T19:52:19.7110001Z
---
`countHandDora` (scoring.ts) feeds `handTilesOf(input)`, which excludes `kita`. In sanma a 3z indicator makes 4z the dora tile, and Tenhou/Majsoul count extracted norths as regular indicator dora on top of the fixed kita dora (also for ura when a 3z ura indicator is flipped). Current math returns only the fixed 1-han-per-kita.

Fix: append `kita` copies of 4z to the tile list for both dora and ura counts; add a regression test (existing tests only cover the 1m/9m wrap).
