## Responsibility
Defines incremental .iflow index maintenance task for changed files only.
## Coupled files
Loaded by prompts/index.ts; complements prompts/init-index.md.
## Contract
Instructs model to emit upsertCards, removePaths, optional root/incomplete; forbids symbols/deps keys.
## Invariants
Only files in change set may be re-summarised; every card uses four FRAS headings.