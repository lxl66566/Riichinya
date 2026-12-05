---
id: chankan-validation
description: Drop the chankan-needs-shouminkan check; chankan robs another player's kan
status: done
priority: 1
type: task
tags: [scoring, bug]
created_at: 2026-12-05T19:42:34.6327665Z
updated_at: 2026-12-05T19:52:19.7104256Z
done_at: 2026-12-05T19:52:19.7104256Z
---
`validateFlags` (scoring.ts) requires the winner's own melds to contain a shouminkan, but chankan robs an opponent's kan, which is never part of the winner's hand. Real chankan hands without a self-drawn kan are rejected, kokushi-over-ankan (which yaku-catalog.ts itself documents as legal) is impossible to input, and the workaround used by scoring.test.ts:589 scores a phantom kan that adds fu, dora and sankantsu.

Fix: delete the check (the library only consumes the flag) and rewrite the test to a kan-less chankan hand.
