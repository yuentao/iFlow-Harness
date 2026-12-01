# shared/super-board.ts

## Responsibility
Aggregates super-agent sessions into board counts, usage, waves, groups, and diagnostic timelines.

## Coupled files
Uses SuperSessionUi and sumSuperUsage from shared/super-agent.ts; outline truncated.

## Contract
Exports SuperBoardSession, SuperBoardAggregate, countSuperBoardSessions, buildSuperBoardAggregate.

## Invariants
Defaults missing runId to "default" and wave to 0; classifies running, retrying, and blocked states.