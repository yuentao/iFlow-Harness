## Responsibility
Defines the long-term memory extraction prompt for stable, reusable cross-session facts.
## Coupled files
No verified coupled files.
## Contract
Uses {{existing}} and {{conversation}}; extracts preferences, conventions, decisions, gotchas; empty facts if none.
## Invariants
Excludes one-off details, code bodies, secrets, temporary paths, unconfirmed guesses; facts use conversation language.