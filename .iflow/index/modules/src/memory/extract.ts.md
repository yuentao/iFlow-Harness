## Responsibility
Builds transcript excerpts for memory extraction and parses model candidates into MemoryCandidateUi.
## Coupled files
Import outline references messages, memory-format, and memory file helpers.
## Contract
Exports ExtractLimits, buildExtractionConversation, ParseCandidateOptions, parseCandidates, and re-exports normalizeFact.
## Invariants
Input clips to 6000 chars. maxFacts=5. minConfidence=0.6. Invalid JSON yields empty. Dedupe uses normalized text.