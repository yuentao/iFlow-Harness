## Responsibility
Defines index schema constants, scope parsing, and manifest grouping helpers.

## Coupled files
No verified coupled files in inputs.

## Contract
Exports schema version 2, token budgets, scope config parsing, path normalization, and grouping.

## Invariants
`INIT_INDEX_SCHEMA_VERSION` is 2; empty scope config is `{ observe: [], exclude: [] }`.