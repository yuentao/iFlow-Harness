## Responsibility
Prompt template that summarises a user request into a short session title in the user's own language.

## Coupled files
Loaded as a template by `prompts/index.ts`.

## Contract
Placeholders `{{retryInstruction}}`, `{{lengthConstraint}}`, `{{languageInstruction}}`, `{{request}}`. Output is title text only.

## Invariants
No quotes, punctuation or explanation. Title language follows the user's request, never the prompt language.
