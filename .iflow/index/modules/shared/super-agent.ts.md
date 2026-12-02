# shared/super-agent.ts

## Responsibility
Defines super-agent session types, limits, todos, diagnostics, and event/retry reducers.

## Coupled files
Referenced by shared/super-board.ts; outline truncated before imports.

## Contract
Exports SuperSessionUi, SuperEvent, applySuperEvent, retrySuperSession, sumSuperUsage, clamp helpers.

## Invariants
Caps todos at 20 items (200 chars each), diagnostics at 200 events, and max attempts at 1-5.