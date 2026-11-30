## Responsibility
Builds queries/prompts and parses model metadata entries.
## Coupled files
shared/messages.ts
## Contract
Exports metadata types, three max constants, buildMetadataQueries, buildModelMetadataPrompt, parseModelMetadata.
## Invariants
Context window range is 1_000..10_000_000; price max is 1_000; entries capped at 80.