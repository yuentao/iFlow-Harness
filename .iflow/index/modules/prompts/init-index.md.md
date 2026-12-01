## Responsibility
Prompt for building the initial machine-first `.iflow/index/` project map with module cards and root index.
## Coupled files
prompts/index.ts imports this template.
## Contract
Requires one JSON object; host writes manifest, symbols and deps; model emits cards, root and incomplete.
## Invariants
One card per source file; FRAS headings; no invented paths, symbols or dependencies.