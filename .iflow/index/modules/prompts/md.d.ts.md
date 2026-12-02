## Responsibility
Ambient TypeScript declaration for `*.md` text imports.

## Coupled files
`prompts/index.ts`

## Contract
`declare module "*.md"` exports a default string `text`.

## Invariants
Exists only to satisfy tsc under Node16 resolution; esbuild and vitest supply the real loader.