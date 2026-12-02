## Responsibility
L2 semantic merge layer: builds the merge prompt, parses and validates the model response, and converts suggestions into `CurationAction`s. Pure logic, no I/O, VSCode or clock access.

## Coupled files
`shared/memory-curate.js` for `CurationAction`. `shared/json-extract.js` for `digObjectDetailed`. Prompt template lives in `prompts/memory-curate.md` and is passed in by the caller.

## Contract
Exports `MergeSuggestion`, `RejectedMerge`, `MergeParseResult`, `MAX_MERGE_FACTS` (40), `buildMergePrompt`, `parseMergeResponse`, `suggestionsToActions`, `chunkFacts`.

## Invariants
Every keep/absorb entry must appear verbatim in the input facts or the suggestion is rejected. Absorb must be non-empty, duplicate-free and disjoint from keep. Merged must differ from keep. Failure never throws; it lands in `rejected`. Template placeholder is `{{facts}}`; a missing placeholder throws.