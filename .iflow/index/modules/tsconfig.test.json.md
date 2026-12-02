## Responsibility
Test-only TypeScript config. Extends the base config with test-friendly module resolution and DOM libs.

## Coupled files
Extends `tsconfig.json`. Includes `src`, `test`, `scripts` and `prompts`.

## Contract
Sets `noEmit`, `module` ESNext, `moduleResolution` Bundler. Adds `DOM`, `DOM.Iterable` libs and `jsx` `react-jsx`. Types are `vite/client` and `node`.

## Invariants
`outDir` is null. This config is type-check only, never an emit target.
