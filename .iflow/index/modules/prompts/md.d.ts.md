## Responsibility
Ambient TypeScript declaration for importing .md files as text.
## Coupled files
prompts/index.ts, vitest.config.ts, esbuild.mjs
## Contract
Declares module "*.md" with default export text: string.
## Invariants
Satisfies tsc for .md imports. Runtime inlining is handled by esbuild and vitest.