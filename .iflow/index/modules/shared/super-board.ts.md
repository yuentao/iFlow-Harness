## Responsibility
Aggregates super-session board counts, usage, waves, groups, diagnostics, and failures.
## Coupled files
Imports shared/super-agent.ts for session UI types and usage/session summaries.
## Contract
Exports board types, default run/wave constants, failure/count/usage aggregates, diagnostics, and predicates.
## Invariants
Default run id is "default"; default wave is 0; failure kinds are retryable, terminal, blocked, interrupted.