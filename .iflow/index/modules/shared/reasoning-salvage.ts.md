## Responsibility
Salvages model output by stripping thinking blocks and extracting the last balanced JSON container.

## Coupled files
No imports shown in the provided outline.

## Contract
Exports stripThinkingBlocks(text), extractJsonCandidate(text) and normalizeModelOutput for content and reasoning pairs.

## Invariants
Complete think blocks and unterminated openers are removed; fenced json blocks are preferred candidates.