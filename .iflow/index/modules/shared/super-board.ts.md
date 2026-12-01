## Responsibility
Aggregates super sessions into board counts, waves, groups, diagnostics and usage summaries.

## Coupled files
Imports SuperSessionUi, sumSuperUsage and summarizeSuperSessions from ./super-agent.js.

## Contract
Exports countSuperBoardSessions, sumSuperBoardUsage, isSuperBoardRunning/Retrying/Blocked and failure/start helpers.

## Invariants
Default run id is default, default wave is 0, and failure kinds are retryable, terminal, blocked or interrupted.