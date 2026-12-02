## Responsibility
Pins `shared/model-metadata.js` query building, prompt building, raw parsing and metadata plan application.

## Coupled files
`shared/model-metadata.js` — the only module under test.

## Contract
Covers `buildMetadataQueries`, `buildModelMetadataPrompt`, `parseModelMetadata`, `planMetadataAdditions` and the `MODEL_METADATA_MAX_*` caps.

## Invariants
Query count is 2 per model id plus 1 market query. Parse caps entries at `MODEL_METADATA_MAX_ENTRIES`. Out-of-range values are rejected.
