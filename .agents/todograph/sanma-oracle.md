---
id: sanma-oracle
description: Extend the kobalab oracle fixture with sanma and payment-split cases
status: done
priority: 2
type: task
tags: [testing, scoring]
created_at: 2026-12-05T17:14:19.1233461Z
updated_at: 2026-12-05T21:28:32.3932728Z
done_at: 2026-12-05T21:28:28.1526317Z
---
Yonma (`src/core/scoring.oracle.test.ts`): every tsumo case's split is re-derived from the base points — `fromDealer` (0 for a dealer winner, double base otherwise), `fromEachNonDealer` (base, or double base when the dealer wins), the payer count, the riichi stick pot and the 300-per-honba surcharge — and has to sum to kobalab's frozen `defen`. All 144 tsumo cases are compared, and the test fails if a tsumo case stops reaching the assertion.

高点法: the engine must rank interpretations by payout and no interpretation may pay above kobalab's frozen `defen`; 24 of the 344 cases report alternatives. The runner-up's exact points are not frozen: kobalab's `Util.hule` returns only the best mianzi's `defen` and does not export `get_hudi`/`get_hupai`/`get_defen`, so re-deriving a second-best would mean reimplementing the yaku and fu tables inside the generator.

Sanma is not feasible from this oracle: `@kobalab/majiang-core` at 7e96429 is four-player only. `lib/hule.js get_defen` allocates `fenpei = [0,0,0,0]`, maps call markers with `% 4`, pays a dealer tsumo as `zhuangjia * 3` and charges `chang * 300` per honba; `lib/board.js` and `lib/game.js` hardcode `player_id = [0,1,2,3]` and `% 4`; there is no 抜き北/北 dora handling and no player-count switch in `lib/rule.js`; `test/data/hule.json` covers `menfeng` 0-3 only.

Instead `src/core/payments.test.ts` holds a hand-checked 三麻 table: 20/25/30/40/50/60/70 fu × 1-4 han (26 cells) plus 満貫 through 役満 tiers, each with child and dealer ron, the two-payer tsumo split (`fromDealer`/`fromEachNonDealer`, `fromPlayers`, `totalReceipt`) and a honba case. Per-payer amounts equal 四麻's; the two recorded divergences are the payer count and the honba surcharge — 200 to the discarder, 100 per tsumo payer, where kobalab's four-player rule charges 300 either way.

The fixture needs no regeneration (the generator emits the same fields) and no engine logic changed: the existing 四麻 expectations still pass unchanged.