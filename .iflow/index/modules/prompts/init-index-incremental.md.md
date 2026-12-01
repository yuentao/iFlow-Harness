## Responsibility
Prompt for incrementally updating `.iflow/index/` from previous manifest, change set, tree and excerpts.
## Coupled files
prompts/index.ts imports this template.
## Contract
Requires one JSON object with upsertCards and removePaths; optional root and incomplete; no symbols or deps keys.
## Invariants
Only changed or added files get cards; unchanged cards stay byte-for-byte; cited paths must exist in inputs.