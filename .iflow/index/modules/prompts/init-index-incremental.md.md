## Responsibility
Prompt template for incremental maintenance of `.iflow/index/` from a change set.
## Coupled files
Imported by `prompts/index.ts`; typed by `prompts/md.d.ts`.
## Contract
Requires atomic host merge into `.iflow/index/`; forbids paths outside `.iflow/index/`.
## Invariants
Only added or modified files are re-summarised; unchanged cards remain byte-for-byte.