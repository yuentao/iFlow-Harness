## Responsibility
Prompt template for summarising a user request into a session title.
## Coupled files
Imported by `prompts/index.ts`; typed by `prompts/md.d.ts`.
## Contract
Plain-text template with `{{retryInstruction}}`, `{{lengthConstraint}}`, `{{languageInstruction}}`, `{{request}}`.
## Invariants
Output title text only; title language follows the user's request language.