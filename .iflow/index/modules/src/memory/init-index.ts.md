## Responsibility
Defines index paths, budgets, ignore patterns, and init-index orchestration constants.
## Coupled files
prompts/index.js, src/memory/knowledge.ts, src/memory/files.ts, src/acp/complete.js.
## Contract
Exports index path constants, managed markers, ignore patterns, and enrichment batch limits.
## Invariants
Index files live under .iflow/index; default excludes include node_modules, .git, and .iflow.