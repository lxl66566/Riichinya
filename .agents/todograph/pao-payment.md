---
id: pao-payment
description: Charge pao responsibility for daisangen and daisuushii instead of the standard ron/tsumo split
status: open
priority: 2
type: task
tags: [core, scoring]
created_at: 2026-12-19T17:43:36.7398397Z
updated_at: 2026-12-20T17:01:31.3714678Z
---
Current state: README, the daisangen/daisuushii yaku catalog stacking notes and the Japanese reference now declare pao (責任払い) unsupported, so user-visible docs match behavior. applyPayment/computeRonPayment/computeTsumoPayment still split ron/tsumo by dealer and payer seats; HandInput, MeldInput and hand details carry no responsibility fields.
Next slice: add the optional caller field to HandInput, CalculatorHandDetail and the entry detail schema, implement the pao branches for daisangen and daisuushii, pass the caller through the calculator record and quick-hand bridges, add oracle cases, and remove the unsupported wording.