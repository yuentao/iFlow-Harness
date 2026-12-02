## Responsibility
Model-facing prompt for incremental `.iflow/index/` maintenance. Specifies upsertCards, removePaths, root and incomplete output keys.

## Coupled files
`prompts/index.ts`, `prompts/init-index.md`

## Contract
Text imported as a string; read by `loadPrompt` and rendered by `renderPrompt`.

## Invariants
Enforces zero-diff rule and four FRAS headings per card. Forbids `symbols` and `deps` keys.