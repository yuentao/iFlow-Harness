## Responsibility
Index generation/enrichment: ignore rules, symbol/dependency extraction, batching, envelope validation, managed pointers.

## Coupled files
None confirmed in excerpt.

## Contract
Exports INDEX_* constants, index types, filterIndexFiles, symbol/dependency extractors, card path and batch helpers.

## Invariants
Index paths stay under .iflow/index. Managed pointers use host markers. Card paths are validated before write.