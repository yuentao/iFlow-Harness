## Responsibility
Generates and maintains `.iflow/index/` cards, root, manifest, drift report; batches LLM enrichment; parses index envelopes.
## Coupled files
`src/memory/knowledge.ts`, `src/memory/service.ts`, `src/memory/files.ts`
## Contract
Exports `INDEX_DIR`, `INDEX_ROOT_CARD`, `INDEX_MANIFEST`, `INDEX_DRIFT_REPORT`, `INDEX_SCOPE_CONFIG`, `DEFAULT_IGNORE_PATTERNS`, `filterIndexFiles`, `extractSymbols`, `extractDependencies`, `cardIndexPath`, `buildEnrichmentOutline`, `partitionEnrichmentBatches`, `validateIndexCardPath`, `parseIndexEnvelope`, `readManagedIndexPointers`.
## Invariants
Cards follow FRAS headings. Enrichment batch limits: 48k chars, 8 files, 6 default concurrency.
