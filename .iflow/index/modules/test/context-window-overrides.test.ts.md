## Responsibility
Tests pure context-window override row parsing, validation, formatting, and whole-table normalization.

## Coupled files
`shared/context-window-overrides`, `vitest`.

## Contract
Asserts row parsing, invalid units/zero/negative rejection, draft validation, canonical formatting, and tolerant normalization.

## Invariants
Invalid rows are null or preserved verbatim; model ids normalize; valid rows emit canonical model=value rows.