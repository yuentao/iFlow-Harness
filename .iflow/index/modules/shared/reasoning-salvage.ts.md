## Responsibility
Salvages JSON from model output by stripping thinking blocks and extracting balanced containers.
## Coupled files
No coupled repo path confirmed from the provided outline.
## Contract
Exports `stripThinkingBlocks`, `extractJsonCandidate`, and `normalizeModelOutput`.
## Invariants
Complete thinking blocks are removed; unclosed openers truncate text; last balanced JSON container is preferred.