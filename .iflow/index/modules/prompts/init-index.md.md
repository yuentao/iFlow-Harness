## Responsibility
Model-facing prompt for initial `.iflow/index/` generation. Defines the full index file set and stable id rules.

## Coupled files
`prompts/index.ts`, `prompts/init-index-incremental.md`

## Contract
Text imported as a string; read by `loadPrompt` and rendered by `renderPrompt`.

## Invariants
One card per source file. `manifest.json`, `symbols.md` and `deps.md` are host-written. Cards use four FRAS headings.