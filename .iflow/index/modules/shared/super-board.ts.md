# shared/super-board.ts

## Responsibility
Aggregates super-agent sessions into board groups, waves, counts, usage, diagnostic summaries and timelines.

## Coupled files
- `shared/super-agent.ts` supplies `SuperSessionUi` and helpers used by this module.

## Contract
Exports `SUPER_BOARD_DEFAULT_RUN_ID` (`"default"`), `SUPER_BOARD_DEFAULT_WAVE` (0), `isSuperBoardRunning`, `isSuperBoardRetrying`, `isSuperBoardBlocked`, `superBoardFailureKind`, `superBoardStartAt`, `countSuperBoardSessions`, `sumSuperBoardUsage`, `summarizeSuperBoardDiagnostics`, `collectSuperBoardDiagnosticTimeline`, `collectSuperSessionDiagnostics`, `aggregateSuperBoardWaves`, `groupSuperBoardSessions`, `buildSuperBoardAggregate`.

## Invariants
Failure kinds are `retryable` | `terminal` | `blocked` | `interrupted`. Counts extend `summarizeSuperSessions`; usage extends `sumSuperUsage`.
