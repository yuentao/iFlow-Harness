## Responsibility
Predicts the three most likely next user operations from the conversation and emits short instructions the user can send as-is.

## Coupled files
Uses `{{user}}`, `{{assistant}}` and `{{tools}}` placeholders. Key shape described in `prompts/followup-keys.md`.

## Contract
Each candidate is at most 20 characters, in the conversation language, specific and inferable from the conversation.

## Invariants
Candidates never suggest deleting data or running dangerous commands. Generic candidates are not allowed.
