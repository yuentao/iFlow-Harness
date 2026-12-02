## Responsibility
Ambient declaration typing `*.md` imports as plain text with a string default export.
## Coupled files
`prompts/index.ts` and every `prompts/*.md` import. Loaders live in esbuild and `vitest.config.ts`.
## Contract
`declare module "*.md"` default-exports `const text: string`.
## Invariants
Exists only to satisfy tsc. Node16 resolution cannot type a `.md` import on its own.