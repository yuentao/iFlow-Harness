## Responsibility
Verifies index generation scope drift, manifest updates, and drift-report output.

## Coupled files
Uses `src/memory/init-index.js`, `shared/init-index.js`, and Node `fs`, `os`, `path` modules.

## Contract
Runs full and incremental generation with `FakeIndexFs`; checks manifest modules, hashes, schema versions, and drift report.

## Invariants
Changed modules update manifest hashes; unaffected modules stay stable; schema-version seeds are tested.