---
id: rule-variant-source-check
description: Verify sanma honba 200/100, ippatsu with chankan/rinshan, and ura/kan edge rules against an external 雀魂 rules source
status: open
priority: 3
type: task
tags: [rules, reference]
created_at: 2026-12-19T19:45:56.1699191Z
updated_at: 2026-12-20T17:01:31.3953521Z
---
The review left a few rule variations unanchored by the local oracle: sanma ron honba 200 vs 300, whether chankan or an own ankan with rinshan keeps ippatsu, and oracle coverage for sanma/kita/shouminkan/haitei. Confirm against 雀魂 rules before changing behavior or the reference texts.
2026-12-21: P2-3's dora-indicator-exceeds-kans warning counts a 北 set aside in sanma (kita) as an extra flipped dora indicator (expectedIndicators = 1 + kans + kita). Confirm that assumption against the same external 雀魂 rule source.