## Responsibility
Prompt for finding semantically duplicated memory facts and proposing merges.
## Coupled files
prompts/index.ts
## Contract
Uses {{facts}} placeholder. Requires JSON object with one key merges.
## Invariants
Keep and absorb entries are copied verbatim. Absorb must not contain keep. Return empty merges when none.