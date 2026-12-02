## Responsibility
Test TypeScript config extending the base with noEmit and DOM/JSX support.

## Coupled files
Extends `./tsconfig.json`; includes `src`, `test`, `scripts`, `prompts`.

## Contract
Sets `noEmit`, ESNext module, Bundler resolution, `react-jsx`, and vite/client plus node types.

## Invariants
rootDir is `.`; outDir is null; test config emits no files.