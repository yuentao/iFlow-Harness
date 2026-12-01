## Responsibility
Prompt template for extracting stable cross-session long-term memory facts from a recent conversation.

## Coupled files
`prompts/followup-keys.md` — defines the `facts` object shape. `prompts/followup-next-steps.md` — sibling follow-up prompt.

## Contract
Placeholders {{existing}}, {{conversation}}. Returns a `facts` array; empty when nothing is worth remembering.

## Invariants
Excludes one-off details, code bodies, secrets, temporary paths, guesses. Facts use the conversation language.