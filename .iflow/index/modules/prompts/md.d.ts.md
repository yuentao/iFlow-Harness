## Responsibility
Type declaration for importing markdown prompt templates as plain text.
## Coupled files
Used by `prompts/index.ts`; `vitest.config.ts` mirrors esbuild text loading.
## Contract
`declare module "*.md"` exports a default `string`.
## Invariants
Only satisfies tsc; host bundle inlines markdown via esbuild loader.