## Responsibility
Persists memory-maintenance fact metadata and fingerprints.

## Coupled files
No coupled files confirmed.

## Contract
Exports constants, FactMeta, emptyMeta, loadMeta, saveMeta, touchFact, pruneMeta, factFingerprint.

## Invariants
Fact keys use sha256 of normalizeFact text; meta lives under memory-maintenance/meta.json.