---
id: pao-payment
description: Charge pao responsibility for daisangen and daisuushii instead of the standard ron/tsumo split
status: open
priority: 2
type: task
tags: [core, scoring]
created_at: 2026-12-19T17:43:36.7398397Z
updated_at: 2026-12-19T17:43:39.2174704Z
---
Current state: applyPayment only splits ron/tsumo by dealer and payer seats, so daisangen and daisuushii hands ignore pao liability.
Next slice: detect the caller that completes the third dragon triplet or fourth wind triplet, split the responsibility payment between caller and discarder/payers for both rules, and add oracle cases.