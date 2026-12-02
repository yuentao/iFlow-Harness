## Responsibility
Pure super-session board aggregation. Exports counts, usage, diagnostics, wave/group aggregation, and aggregate builder.

## Coupled files
Extends `SuperSessionUi` from `shared/super-agent.ts`; uses super-session summaries and usage.

## Contract
Exports counts, usage, diagnostics, wave/group aggregation, and `buildSuperBoardAggregate`.

## Invariants
Default run id is `default` and default wave is `0`. Running/retrying/blocked predicates derive from session state.