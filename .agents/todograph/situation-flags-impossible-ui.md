---
id: situation-flags-impossible-ui
description: Disable situation options the hand rules out (riichi on an open hand, rinshan without a kan, conflicting special wins)
status: done
priority: 2
type: task
tags: [calculator, ui]
created_at: 2026-12-19T19:09:06.5510971Z
updated_at: 2026-12-19T19:28:28.5959315Z
done_at: 2026-12-19T19:23:07.9469315Z
---
Fixed the situation panel checks for impossible combinations: riichi and double riichi on an open hand, rinshan without a kan or sanma nuki, houtei plus chankan, and tenhou clearing conflicting flags. Ippatsu with kita stays allowed because the input does not track whether a north was set aside inside the ippatsu window.