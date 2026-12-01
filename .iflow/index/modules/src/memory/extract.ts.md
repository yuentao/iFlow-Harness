## Responsibility
Builds extraction conversations and parses memory candidate facts.
## Coupled files
src/memory/files.ts
## Contract
Exports ExtractLimits, buildExtractionConversation, ParseCandidateOptions, parseCandidates.
## Invariants
Candidate facts are normalized and de-duplicated by normalized text.