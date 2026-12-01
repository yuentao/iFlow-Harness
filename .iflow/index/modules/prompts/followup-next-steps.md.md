## Responsibility
Prompt template predicting the three most likely next user operations from a conversation.

## Coupled files
`prompts/followup-keys.md` — defines the `nextSteps` array. `prompts/followup-title.md` — sibling follow-up prompt.

## Contract
Placeholders {{user}}, {{assistant}}, {{tools}}. Returns 3 candidates of at most 20 characters each.

## Invariants
Candidates use the conversation language, stay specific and self-contained. Never suggest deletion or dangerous commands.