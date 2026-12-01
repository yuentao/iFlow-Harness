## Responsibility
Runtime contract tests for usage provenance types in shared/messages.js and backward compatibility.
## Coupled files
Imports shared/messages.js; covers emptySessionUsage and annotated SessionUsageUi.
## Contract
Checks UsageNumberSource and ModelMetadataSource vocabularies; annotated snapshot preserves numeric fields.
## Invariants
emptySessionUsage remains provenance-free; legacy booleans and persisted transcripts stay valid.