## Responsibility
Prompt for updating the `.iflow/index/` file set from a change set only. Emits one JSON object.
## Coupled files
`prompts/index.ts` loads it. `prompts/init-index.md` covers the full initial build.
## Contract
Requires `upsertCards` and `removePaths`; `root` and `incomplete` only when changed. FRAS headings per card.
## Invariants
Only added or modified files are re-summarised. No invented paths. No `symbols` or `deps` keys.