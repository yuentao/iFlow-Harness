## Responsibility
Prompt template summarising the user request into a session title written in the user's own language.

## Coupled files
Title field shape documented in `prompts/followup-keys.md`; no import edges confirmed from inputs.

## Contract
Interpolates `{{retryInstruction}}`, `{{lengthConstraint}}`, `{{languageInstruction}}`, `{{request}}`. Output is title text only, no quotes or punctuation.

## Invariants
Output language follows the user's request language, never the English instruction language; English technical terms do not force an English title.
