## Responsibility
Builds the transcript excerpt for memory extraction and parses the model's JSON into validated `MemoryCandidateUi` facts. Pure data builder plus validator.

## Coupled files
`shared/messages.js` for `Block`, `MemoryCandidateUi`, `MemoryCategory`, `MemoryScope`. `shared/memory-format.js` for `normalizeFact`, re-exported here. `src/memory/files.js` for `sha256`.

## Contract
Exports `ExtractLimits`, `buildExtractionConversation`, `ParseCandidateOptions`, `parseCandidates`. Defaults: `maxInputChars` 6000, `maxFacts` 5, `minConfidence` 0.6.

## Invariants
Excerpt takes newest blocks until the input budget is used. Parse failures degrade to `[]` and never guess a fact. Duplicate facts are dropped by normalized text, and candidates below 0.6 confidence are dropped. Allowed categories: preference, convention, decision, gotcha, other.