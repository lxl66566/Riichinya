---
id: update-banner-visibility
description: UpdateBanner sits in the scrolled content with neutral styling; make it sticky, accent-colored, and a stable live region
status: done
priority: 2
type: task
tags: [pwa, update, ui]
created_at: 2026-12-31T17:50:09.3268461Z
updated_at: 2026-12-31T17:58:58.9769237Z
done_at: 2026-12-31T17:58:58.9769237Z
---
The banner is easy to miss: it lives at the top of the scrollable main area (scrolls out of view; mobile has no header and attention is on the calculator), uses surface-sunken at 13px with an sm button, and appears without motion.

Current state: role=status div is conditionally mounted via Show, so some browsers skip announcing a live region that is inserted together with its content.

Next slice: pin the banner (sticky top: var(--header-h) on desktop, top:0 on mobile, raised surface + shadow-sm so content scrolls under), restyle with accent-soft background + accent border/text and an md button, add a one-time slide-in, and keep the role=status container permanently mounted with inner content toggled. Re-check e2e/offline.spec expectations if any selector text changes.
Implemented 2026-12-21: the banner sticks below the header (top-0 on phones, min-720px uses --header-h), uses accent-soft/accent palette with an md button and shadow-md, enters with a 200ms slide-in (.ui-update-banner keyframes in components.css, covered by the reduced-motion zeroing), and the role=status region stays mounted with only the content toggled. Verified via tsc/oxlint/oxfmt and the built CSS containing the keyframes; no e2e run.