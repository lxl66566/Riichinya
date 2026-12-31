---
id: drop-typescript6-compat-alias
description: Drop the @typescript/typescript6 alias once typescript-eslint supports TS >= 7.1 (typescript-eslint#10940)
status: open
priority: 3
type: task
tags: [tooling]
created_at: 2026-12-31T18:22:18.2373145Z
updated_at: 2026-12-31T18:22:18.2373145Z
---
package.json maps typescript to npm:@typescript/typescript6@^6.0.2 so typescript-eslint resolves the TS 6.0 JS API (its peer range is >=4.8.4 <6.1.0 and it throws at import when typescript resolves to >=7), while @typescript/native (npm:typescript@^7.1.2) provides the native tsc used by pnpm check. Support for TS >=7.1 is tracked in typescript-eslint issue 10940; once a release ships it, map typescript back to npm:typescript@^7 and drop the compat alias.