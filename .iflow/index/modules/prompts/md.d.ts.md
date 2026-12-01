## Responsibility
Ambient TypeScript declaration for importing .md files as text strings.
## Coupled files
Used by prompts/index.ts imports; build loader configured in esbuild.mjs and vitest.config.ts.
## Contract
Declares module "*.md" with default export text: string.
## Invariants
tsc Node16 resolution needs this declaration; runtime inlining is host build concern.