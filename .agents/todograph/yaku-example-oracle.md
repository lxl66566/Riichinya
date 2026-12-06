---
id: yaku-example-oracle
description: Score every 役種 example hand through the engine so an illustration that no longer yields its yaku fails a test.
status: done
priority: 2
type: task
created_at: 2026-12-05T22:38:19.8005123Z
updated_at: 2026-12-06T04:51:06.7834084Z
done_at: 2026-12-06T04:51:06.7834084Z
---
`YAKU_ROWS[].example` drives the illustrated 役種表, but `yaku-catalog.test.ts` only checks tile counts, kan faces and that the winning tile is present. A hand that scores to the wrong yaku or misses its wait would ship unnoticed.

Feed each example back through `scoreHand` and assert the row's yaku name appears. Situational rows need flags (`riichi`, `tsumo`, `haitei`, `chankan`, ...) and kan rows need meld inputs, so the example type likely needs an explicit scoring condition alongside the displayed groups.