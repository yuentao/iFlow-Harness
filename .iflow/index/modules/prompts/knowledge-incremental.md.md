## Responsibility
Prompt template that updates an existing project knowledge index from a change summary and file excerpts.

## Coupled files
Loaded as a template by `prompts/index.ts`.

## Contract
Placeholders `{{previous}}`, `{{changes}}`, `{{tree}}`, `{{excerpts}}`. Output is the complete updated Markdown document, not a diff.

## Invariants
Original section structure kept verbatim. Unaffected sections preserved; stale mentions dropped; nothing invented.
