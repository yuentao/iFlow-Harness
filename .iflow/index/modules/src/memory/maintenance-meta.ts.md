## Responsibility
Sidecar metadata for memory maintenance: fact fingerprints, load/save, touch counters, prune.

## Coupled files
- src/memory/files.ts

## Contract
Exports maintenance constants/types, emptyMeta, path helpers, factFingerprint, loadMeta, saveMeta, touchFact, pruneMeta.

## Invariants
Meta lives at memory-maintenance/meta.json. Fact key is sha256 of normalizeFact. Memory files remain byte-identical.