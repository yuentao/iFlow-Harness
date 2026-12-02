# src/memory/init-index.ts

## Responsibility
Defines `.iflow/index` paths, ignore rules, symbol/dependency extraction, batching and envelope parsing.

## Coupled files
Imports `vscode` and `node:path`; uses `IgnoreRule`, `SourceDoc`, `ExtractedSymbol`, `DepEdge` from other modules.

## Contract
Exports `INDEX_DIR`, `INDEX_ROOT_CARD`, `INDEX_MANIFEST`, `extractSymbols`, `extractDependencies`, `parseIndexEnvelope`.

## Invariants
`ENRICH_BATCH_MAX_FILES` is 8 and `ENRICH_MAX_CONCURRENCY` 8; managed block markers delimit inserted index text.
