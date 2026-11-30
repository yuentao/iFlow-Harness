## Responsibility
Bundles the extension host and copies notification binaries.

## Coupled files
`src/extension.ts`, `dist/extension.cjs`, `vendor/os-notify`

## Contract
Builds `dist/extension.cjs` as CJS with `vscode` external; minifies, keeps names, emits sourcemap.

## Invariants
Output remains CJS despite `package.json` type module; `.md` files load as text.