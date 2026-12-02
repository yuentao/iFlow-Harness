## Responsibility
Prompt template predicting the three operations the user is most likely to do next after a reply.

## Coupled files
Candidate output consumed per `prompts/followup-keys.md`; no import edges confirmed from inputs.

## Contract
Interpolates `{{user}}`, `{{assistant}}`, `{{tools}}`. Output is three short sendable instructions of at most 20 characters.

## Invariants
Same language as the conversation; inferable and specific; never suggest deleting data or dangerous commands.
