## Responsibility
Resolves model context windows and costs with tables, overrides, and estimation helpers.
## Coupled files
ModelMetadataSource and SessionUsageUi type imports.
## Contract
Exports default window, context/cost tables, normalizeModelId, override/cost parsers, resolvers.
## Invariants
Default context window 32_768; model IDs normalized; cost rows input,output; overrides keyed by model.