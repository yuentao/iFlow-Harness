## Responsibility
Generates a short session title from the user request, written in the language the user actually used.

## Coupled files
Uses `{{request}}`, `{{retryInstruction}}`, `{{languageInstruction}}` and `{{lengthConstraint}}` placeholders.

## Contract
Output is the title text only: no quotes, no punctuation, no explanation. Length follows the length constraint.

## Invariants
Title language follows the user's wording, not the English instructions or English technical terms in the request.
