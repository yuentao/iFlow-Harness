## Responsibility
Ambient TypeScript declaration for importing `*.md` files as plain text strings.
## Coupled files
Supports imports in prompts/index.ts; mirrors loaders in esbuild.mjs and vitest.config.ts.
## Contract
Declares module `*.md` with default export `text: string`.
## Invariants
Required for tsc with Node16 resolution; runtime text loading is handled by build and test tooling.