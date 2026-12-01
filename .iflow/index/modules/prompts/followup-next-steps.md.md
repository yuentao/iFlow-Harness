## Responsibility
Defines the prompt that predicts the user's next three likely operations.
## Coupled files
No verified coupled files.
## Contract
Uses {{user}}, {{assistant}}, {{tools}}; returns short, specific, safe, same-language candidates.
## Invariants
Candidates are sendable as-is, inferable from the conversation, and never suggest deletion or dangerous commands.