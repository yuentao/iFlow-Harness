## Responsibility
Reads/writes CLI settings, resolves active endpoint, queries model IDs, manages thinking rules.
## Coupled files
No coupled files confirmed in excerpt.
## Contract
Exports readActiveEndpoint, queryModelIds, readCliSettings, updateCliSettings, applyThinkingRules.
## Invariants
Settings and thinking-rule writes use retryable atomic replace.