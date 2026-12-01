## Responsibility
Salvages model JSON from reasoning text and strips thinking blocks.
## Coupled files
No coupled file path confirmed in the provided excerpt.
## Contract
Exports stripThinkingBlocks, extractJsonCandidate, and normalizeModelOutput.
## Invariants
Only complete think blocks are stripped; JSON candidates come from fenced or last balanced containers.