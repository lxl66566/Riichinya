---
id: double-ron-rule-variants
description: Double ron hard-codes the Mahjong Soul ruleset (full-burden, pot and honba to the nearest winner); atamahane and honba-per-winner are unsupported
status: cancelled
priority: 3
type: decision
tags: [calculator, rules]
created_at: 2027-01-01T15:56:16.1587124Z
updated_at: 2027-01-01T16:06:49.1809711Z
---
The double-ron batch write in src/pages/calculator/apply/double-ron.ts assumes the Mahjong Soul段位戦 defaults: every winner is paid in full by the discarder, and the stick pot plus honba go only to the winner nearest the discarder in turn order. Decide whether a rule toggle for atamahane (head-bump) or honba paid by each winner is worth maintaining; if yes, thread a rule option through honbaBonus and the batch write.

Cancelled: superseded by multi-ron-rule-variants after the feature was generalized from double ron to N winners.