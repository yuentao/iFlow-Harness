## Responsibility
Summarises the user request as a short session title.

## Coupled files
prompts/followup-keys.md carries the title string this prompt fills.

## Contract
Placeholders {{retryInstruction}}, {{lengthConstraint}}, {{languageInstruction}}, {{request}}. Output is the title text only, without quotes, punctuation or explanation.

## Invariants
Title language follows the user's own wording, never the language of these instructions.