## Responsibility
Prompt template that summarises a user request into a short session title in the user's language.

## Coupled files
`prompts/followup-next-steps.md`, `prompts/followup-memory.md` — sibling follow-up prompts.

## Contract
Placeholders {{retryInstruction}}, {{lengthConstraint}}, {{languageInstruction}}, {{request}}. Output title text only.

## Invariants
Output language follows the user's wording, never the English prompt. No quotes, no punctuation, no explanation.