# prompts/followup-title.md

## Responsibility
Prompt template summarizing a user request into a plain-text session title.

## Coupled files
None explicitly referenced in provided inputs.

## Contract
Accepts {{retryInstruction}}, {{lengthConstraint}}, {{languageInstruction}}, {{request}}.

## Invariants
Outputs title text only without quotes or punctuation; follows the user request language.