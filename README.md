# my-solid-template

My SolidJS template.

Vite + TypeScript + UnoCSS, linted by oxlint and ESLint, formatted by oxfmt.

## Recommended IDE Setup

[VSCode](https://code.visualstudio.com/) + [UnoCSS](https://unocss.net/integrations/vscode) + [Oxc](https://marketplace.visualstudio.com/items?itemName=oxc.oxc-vscode)

## Side-effect policy

Importing a module must stay free of observable effects. Initialization runs from a function, a component lifecycle or the entry module.

- `src/index.tsx` is the entry module, the only module shipped to the browser that may run code at import time.
- CSS can be imported for its side effects in any module.
- `package.json` declares `"sideEffects": ["./src/index.tsx", "**/*.css"]`. Vite drops any other module whose exports are unused, without a warning.
- A CSS file is kept only while the module importing it is kept. Global styles belong in the entry module.
- `@lxl66566/eslint-plugin-import-purity` enforces the policy on `src/**/*.{js,ts,tsx}`, except the entry module and test files, with its `no-top-level-side-effects` rule. Its options in `eslint.config.js` take glob patterns where `*` matches any characters but `/` and `**` matches any characters: `allowedCalls` lists the callees that may run at the top level, for example `v.*`, and `allowSideEffectImports` lists the specifiers that may be imported for their side effects.
- `import.meta.glob` is allowed only while lazy: `eager: true` evaluates every matched module on import.

Keep the entry path in `index.html`, the `sideEffects` field and the `ignores` list in `eslint.config.js` in sync when moving or renaming the entry module. Add other style formats such as SCSS to both `sideEffects` and `allowSideEffectImports`.

## Lint stack

- oxlint gives fast feedback on core, import, vitest and TypeScript rules.
- ESLint adds type-aware TypeScript rules, Solid rules, regexp rules, perfectionist sort rules and the import-time purity rule from `@lxl66566/eslint-plugin-import-purity`.
- oxfmt formats code and sorts imports.
