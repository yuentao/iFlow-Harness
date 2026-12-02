## Responsibility
Instructs extraction of stable long-term memory facts from a conversation and comparison against the existing entries.

## Coupled files
Uses `{{existing}}` and `{{conversation}}` placeholders. Fact shape described in `prompts/followup-keys.md`.

## Contract
Returns a `facts` array, empty when nothing is worth remembering. Each fact is written in the conversation language.

## Invariants
No duplicate adds of existing facts. Outdated or merged entries become one `update` carrying the existing `[id]` in `targetId`.
