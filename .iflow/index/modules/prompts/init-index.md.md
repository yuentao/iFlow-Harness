## Responsibility
Defines full .iflow index build task and output contract.
## Coupled files
Loaded by prompts/index.ts; related incremental variant is prompts/init-index-incremental.md.
## Contract
Specifies root.md, module cards, incomplete.md; forbids emitting manifest.json, symbols, deps.
## Invariants
One card per source file; four FRAS headings; pointers stay inside .iflow/index/.