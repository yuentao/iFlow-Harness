## Responsibility
Unit tests for model metadata query building, prompt assembly, response parsing and addition planning.

## Coupled files
`../shared/model-metadata.js`.

## Contract
Imports `buildMetadataQueries`, `buildModelMetadataPrompt`, `parseModelMetadata`, `planMetadataAdditions`, `MODEL_METADATA_MAX_ENTRIES`, `MODEL_METADATA_MAX_MODEL_IDS`, `MODEL_METADATA_MAX_QUERIES`.

## Invariants
Queries are `<id> 价格` and `<id> 上下文长度` plus one market query; repeated ids are deduped; entry and id caps are enforced.
