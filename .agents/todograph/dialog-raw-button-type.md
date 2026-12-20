---
id: dialog-raw-button-type
description: Dialog wraps children in a form; raw buttons inside dialogs must set type="button"
status: open
priority: 3
type: task
tags: [ui, forms]
created_at: 2026-12-20T17:01:54.868549Z
updated_at: 2026-12-20T17:01:54.868549Z
---
Dialog renders children and actions inside a <form>, so a raw <button> without an explicit type defaults to submit and fires the dialog onSubmit (the primary action) instead of its own handler. Shared Button already defaults to type="button" and current raw buttons in dialogs set it, but the invariant lives only in review.

Next slice: add a guard, such as a unit test rendering dialog content or a lint rule, so a raw button inside Dialog must set type="button" while only the primary action opts into type="submit".