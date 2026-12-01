## Responsibility
Runtime tests for usage provenance type contract and backward-compatible session usage shape.

## Coupled files
shared/messages.ts

## Contract
Checks UsageNumberSource and ModelMetadataSource vocabularies; emptySessionUsage stays provenance-free; annotated snapshot round-trips.

## Invariants
Sources, capturedAt, sourceUrl absent from empty usage; numeric fields and legacy booleans unchanged.