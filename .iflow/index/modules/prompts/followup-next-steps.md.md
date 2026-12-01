## Responsibility
Predicts the three operations the user is most likely to perform next from the conversation.

## Coupled files
prompts/followup-keys.md carries the nextSteps array this prompt fills.

## Contract
Placeholders {{user}}, {{assistant}}, {{tools}}. Returns 3 candidates of at most 20 characters each, sendable as-is.

## Invariants
Candidates use the conversation language, are specific, and never suggest deleting data or dangerous commands.