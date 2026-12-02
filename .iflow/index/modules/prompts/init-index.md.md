## Responsibility
Prompt for building the initial `.iflow/index/` project map: root index, per-file module cards, incomplete file.
## Coupled files
`prompts/index.ts` loads it. `prompts/init-index-incremental.md` handles later change sets.
## Contract
Emits JSON with `root`, `upsertCards`, `removePaths` and `incomplete`. One card per source file.
## Invariants
`manifest.json`, `symbols.md` and `deps.md` are host-written. No invented paths, symbols or line numbers.