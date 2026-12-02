# prompts/followup-next-steps.md

## Responsibility
Prompt template predicting the 3 most likely follow-up instructions from a conversation turn.

## Coupled files
None explicitly referenced in provided inputs.

## Contract
Accepts {{user}}, {{assistant}}, {{tools}}; requests 3 specific actionable candidates.

## Invariants
Each candidate is at most 20 characters, matches conversation language, and avoids danger.