## Responsibility
Base TypeScript compiler configuration for the extension sources. Emits declarations and source maps to `dist`.

## Coupled files
Included roots are `src`, `shared` and `prompts`. Extended by `tsconfig.test.json`.

## Contract
Target and lib are ES2022 with `module`/`moduleResolution` Node16. `strict` and `noUncheckedIndexedAccess` are on. `types` is `["node"]` only.

## Invariants
`rootDir` is `.`. `skipLibCheck` and `esModuleInterop` are on. `test` and `scripts` are excluded from this config.
