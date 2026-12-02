## Responsibility
Locks usage provenance vocabulary and backward-compatible `SessionUsageUi` field shapes in `shared/messages`.
## Coupled files
Imports `shared/messages` and `vitest`; uses `emptySessionUsage`, `SessionUsageUi`, and source types.
## Contract
Asserts three usage-number sources, four metadata sources, provenance-free empty usage, and annotated snapshot values.
## Invariants
Legacy booleans remain unchanged; new fields are optional and never replace numeric fields.