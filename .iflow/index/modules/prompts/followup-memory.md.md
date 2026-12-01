## Responsibility
Extracts stable, reusable long-term memory facts from a recent conversation for later coding tasks.

## Coupled files
prompts/followup-keys.md defines the facts object shape returned by this prompt.

## Contract
Placeholders {{existing}} and {{conversation}}. Returns a facts array; returns an empty array when nothing is worth remembering.

## Invariants
Exclude one-off task details, code bodies, secrets, temporary paths and unconfirmed guesses. Each fact uses the conversation language.