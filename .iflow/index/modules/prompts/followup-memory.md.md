## Responsibility
Prompt template that extracts long-term, reusable facts about preferences, conventions, decisions and gotchas from a conversation.

## Coupled files
Fact shape follows `prompts/followup-keys.md`; none confirmed beyond that.

## Contract
Interpolates `{{existing}}` and `{{conversation}}`. Returns a facts array, empty when nothing is worth remembering.

## Invariants
Excludes one-off task details, code bodies, secrets, temporary paths and unconfirmed guesses; each fact written in the conversation's language.
