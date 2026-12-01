# prompts/followup-memory.md

## Responsibility
Prompt template for extracting reusable cross-session long-term memory facts from conversation.

## Coupled files
None explicitly referenced in provided inputs.

## Contract
Accepts {{existing}} and {{conversation}}; guides extraction of stable memory facts.

## Invariants
Excludes one-off tasks, code, secrets, temp paths, and guesses; matches conversation language.