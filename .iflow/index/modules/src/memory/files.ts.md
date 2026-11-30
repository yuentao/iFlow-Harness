## Responsibility
Provides memory file paths, context filenames, hashing, and fact append/parse helpers.
## Coupled files
shared/memory-format.js, src/acp/models-query.js.
## Contract
Exports marker and default context constants, path/hash helpers, ParsedMemoryFact, appendFact, parseFacts.
## Invariants
Fact edits target the iFlow Added Memories marker and preserve surrounding sections.