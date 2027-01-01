---
id: multi-ron-rule-variants
description: Multi-winner ron hard-codes the Mahjong Soul ruleset (full-burden, pot and honba to the nearest winner); atamahane variants unsupported
status: open
priority: 3
type: decision
tags: [calculator, rules]
created_at: 2027-01-01T16:06:54.8492527Z
updated_at: 2027-01-01T16:06:54.8492527Z
---
The multi-ron batch write in src/pages/calculator/apply/multi-ron.ts assumes the Mahjong Soul段位戦 defaults for any winner count: every winner is paid in full by the discarder, and the stick pot plus honba go only to the winner nearest the discarder in turn order. Decide whether a rule toggle for atamahane (head-bump) or honba paid by each winner is worth maintaining; if yes, thread a rule option through honbaBonus and the batch write.