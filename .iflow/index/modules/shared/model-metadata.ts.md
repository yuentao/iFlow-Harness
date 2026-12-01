## Responsibility
Builds model-metadata queries/prompts, parses metadata JSON, and plans additions with grounding checks.
## Coupled files
Uses `digObject` from a relative JSON-extract helper.
## Contract
Exports metadata types, limits, query/prompt builders, parser, and `planMetadataAdditions`.
## Invariants
Validates context windows 1,000–10,000,000 and prices ≤1,000; entries must be source-grounded.