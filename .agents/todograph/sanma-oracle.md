---
id: sanma-oracle
description: Extend the kobalab oracle fixture with sanma and payment-split cases
status: open
priority: 2
type: task
tags: [testing, scoring]
created_at: 2026-12-05T17:14:19.1233461Z
updated_at: 2026-12-05T17:14:19.1233461Z
---
The oracle fixture only replays 四麻 hands and compares `fromPlayers` + fu/han. Sanma 北抜き, the 3-payer tsumo split, `tsumo.fromDealer`/`tsumo.fromEachNonDealer` and the second-best interpretation (高点法) are not cross-checked.

Next slice: generate sanma cases (kobalab 3-seat or the Python `mahjong` repo), assert the tsumo split fields, and assert `interpretations[1]` where the fixture records an alternative.