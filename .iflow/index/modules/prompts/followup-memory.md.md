## Responsibility
Prompt for extracting stable cross-session long-term memory facts from conversation.

## Coupled files
prompts/followup-keys.md

## Contract
Uses `{{existing}}` and `{{conversation}}`; returns empty facts array when nothing qualifies.

## Invariants
Excludes one-off details, code bodies, secrets, temporary paths, and guesses.