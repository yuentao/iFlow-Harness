## Responsibility
Ambient TypeScript module declaration typing *.md imports as default string.

## Coupled files
prompts/index.ts and vitest.config.ts share the *.md text-import contract.

## Contract
Declares module "*.md" with default export text of type string for Node16 tsc resolution.

## Invariants
Matches esbuild.mjs text loader and vitest.config.ts plugin; contains no runtime code.