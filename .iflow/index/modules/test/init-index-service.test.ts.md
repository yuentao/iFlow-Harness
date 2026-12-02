## Responsibility
Service-level tests for `runIndexGeneration`: card writes, manifest persistence, incremental runs, envelope parsing, card sanitising and managed AGENTS.md block edits.
## Coupled files
`src/memory/init-index.js`, `shared/init-index.js`
## Contract
Fake `IndexFs` records writes and prompts; deps supply `IndexCompletion`, `Tokenizer`, `IndexSourceFile` and `EnrichmentBatchProgress`.
## Invariants
Uses `makeModuleId`, `parseIndexEnvelope`, `setManagedIndexBlock` and `INDEX_POINTER`; symbols file is host-written, not model output.
