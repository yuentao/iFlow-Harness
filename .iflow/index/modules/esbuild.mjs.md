## Responsibility
Build script bundles `src/extension.ts` to `dist/extension.cjs` as CJS for the VS Code extension host.
## Coupled files
`src/extension.ts`, `package.json`, `vendor/os-notify`.
## Contract
Writes `dist/extension.cjs`, keeps names, enables sourcemap, loads `.md` as text, copies notifier binaries.
## Invariants
Requires `npm ci` before build; notifier binaries ship outside `node_modules`; host bundle is minified.