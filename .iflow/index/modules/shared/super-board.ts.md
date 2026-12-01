## Responsibility
Aggregates super sessions into board counts, usage, waves, groups, and diagnostics.
## Coupled files
- `shared/super-agent.ts`
## Contract
Exports SuperBoardSession, defaults, failure kind, predicates, count/sum helpers, wave/group aggregation.
## Invariants
Default run id is `default`. Default wave is 0. Failure kinds are retryable, terminal, blocked, interrupted.