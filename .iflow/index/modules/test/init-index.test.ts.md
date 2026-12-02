## Responsibility
Unit tests for `shared/init-index.js` helpers: ids, aliases, hashing, diffing, pointers, references, budgets, grouping, centrality and sanitising.
## Coupled files
`shared/init-index.js`
## Contract
Covers `makeModuleId`, `makeSymbolId`, alias map/register/resolve functions, `diffIndexEntries`, `checkIndexReferences`, `evaluateCardOutputBudget`, `rankPathsByCentrality`, `sanitizeCardPathRefs`, `parseIndexScopeConfig`, `computeIndexDrift`.
## Invariants
Reads `INIT_INDEX_SCHEMA_VERSION`, `CARD_SECTION_TITLES` and `INDEX_TOKEN_BUDGETS`; manifest fixtures are parsed and serialised round-trip.
