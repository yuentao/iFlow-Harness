## Responsibility
Pure memory-curation merge logic. Builds prompts, parses replies, validates suggestions and maps actions.
## Coupled files
Imports ../../shared/json-extract.js and ../../shared/memory-curate.js; prompt template is supplied by caller.
## Contract
Exports MAX_MERGE_FACTS, buildMergePrompt, parseMergeResponse, suggestionsToActions and chunkFacts.
## Invariants
keep and absorb must be verbatim input facts; invalid suggestions enter rejected; module has no I/O, VSCode or clock.