## Responsibility
Ambient TypeScript declaration that types `.md` imports as plain text strings.

## Coupled files
`prompts/index.ts`, `esbuild.mjs`, `vitest.config.ts`.

## Contract
`declare module "*.md"` with a default export `const text: string`.

## Invariants
Templates are inlined by esbuild's `loader: { ".md": "text" }`. Node16 resolution cannot type a `.md` import alone.
