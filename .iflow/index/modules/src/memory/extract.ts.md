# src/memory/extract.ts

## Responsibility
Builds a clipped transcript excerpt and parses model JSON into deduplicated memory candidates.

## Coupled files
Imports `./files.js`, `../../shared/memory-format.js`, `../../shared/messages.js`, `shared/turn-followup.ts`.

## Contract
Exports `ExtractLimits`, `buildExtractionConversation`, `ParseCandidateOptions`, `parseCandidates`, and `normalizeFact`.

## Invariants
Transcript clips newest blocks to 6000 chars. Parsing enforces `maxFacts` 5, `minConfidence` 0.6, dedupe, categories.