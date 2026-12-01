## Responsibility
Resolves context-window sizes, cost tables and usage estimates by model.
## Coupled files
shared/context-window-overrides.ts consumes normalizeModelId for override rows.
## Contract
Exports default window, context/cost tables, normalizeModelId, override parsers, resolveContextWindow and cost helpers.
## Invariants
Default window is 32768; model ids strip provider prefixes; overrides and cost entries parse key=value records.