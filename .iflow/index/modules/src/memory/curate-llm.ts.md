## Responsibility
Builds merge prompts and parses LLM merge suggestions into curation actions.
## Coupled files
shared/memory-curate.js, shared/json-extract.js.
## Contract
Exports merge result types, MAX_MERGE_FACTS, buildMergePrompt, parseMergeResponse, suggestionsToActions.
## Invariants
Caps merge facts at MAX_MERGE_FACTS and rejects suggestions with unknown facts.