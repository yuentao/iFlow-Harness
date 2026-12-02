## Responsibility
Plain-text follow-up prompt template requesting one JSON object with specified analysis keys and sections.

## Coupled files
prompts/index.ts imports prompts/followup.md as text.

## Contract
Substitutes {{keys}} and {{sections}} placeholders; forbids tool calls, code fences, and extra keys.

## Invariants
Output must be one JSON object matching only keys listed via {{keys}} with no additions or renames.