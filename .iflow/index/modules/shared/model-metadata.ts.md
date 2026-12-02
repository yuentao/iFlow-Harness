## Responsibility
Builds model-metadata research queries and prompts, parses grounded metadata JSON, and plans additions against existing entries.

## Coupled files
Imports `digObject` from `shared/json-extract.ts`. Consumed by host model-metadata refresh logic.

## Contract
Exports `ModelMetadataEntry`, `MetadataSource`, `ExistingMetadata`, `MetadataAdditions`, limits (`MODEL_METADATA_MAX_ENTRIES` 80, `..._MAX_MODEL_IDS` 60, `..._MAX_QUERIES` 30), `buildMetadataQueries`, `buildModelMetadataPrompt`, `parseModelMetadata`, `planMetadataAdditions`.

## Invariants
Context windows clamp to 1_000–10_000_000. Prices clamp to a max of 1_000. Entries are kept only when grounded in a cited source.