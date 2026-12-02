## Responsibility
Drift and scope-config tests for `runIndexGeneration` using a fake in-memory `IndexFs`.
## Coupled files
`src/memory/init-index.js`, `shared/init-index.js`
## Contract
Imports `INDEX_DIR`, `INDEX_DRIFT_REPORT`, `INDEX_MANIFEST`, `INDEX_SCOPE_CONFIG`, `runIndexGeneration`, `INIT_INDEX_SCHEMA_VERSION`, `hashContent`, `parseManifest`, `serializeManifest`.
## Invariants
Uses `mkdtempSync` temp workspace roots cleaned in `afterAll`; covers old and future schema versions plus drift-report writes.
