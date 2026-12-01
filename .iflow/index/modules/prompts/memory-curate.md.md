## Responsibility
Plain-text prompt template for identifying duplicate memory facts and proposing merges.

## Coupled files
prompts/index.ts imports prompts/memory-curate.md as text.

## Contract
Substitutes {{facts}} and requests JSON with merges array of keep, absorb, merged, and reason.

## Invariants
keep and absorb entries must be verbatim from {{facts}}; tools and code fences are forbidden.