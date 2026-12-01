## Responsibility
Aggregates super-session board state, counts, diagnostics, and usage.
## Coupled files
shared/super-agent.ts
## Contract
Exports board defaults, failure/aggregate types, predicates, counts, and usage/diagnostic summaries.
## Invariants
Board groups by run ID and wave; failure kind falls back from lastError.kind.