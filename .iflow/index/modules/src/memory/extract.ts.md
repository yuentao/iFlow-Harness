## Responsibility
Builds extraction conversations and parses memory candidates from LLM responses.
## Coupled files
shared/messages.js, shared/memory-format.js, src/memory/files.ts.
## Contract
Exports ExtractLimits, buildExtractionConversation, ParseCandidateOptions, parseCandidates, normalizeFact.
## Invariants
Caps input characters, facts, and confidence; filters duplicates and disallowed scopes.