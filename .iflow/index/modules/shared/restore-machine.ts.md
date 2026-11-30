## Responsibility
Pure session-restore state machine mapping state and event to next action.
## Coupled files
src/panel/session-restore.ts consumes the restore chain; no VSCode imports.
## Contract
Exports RestorePhase, RestoreNext, RestoreEvent, RestoreMachineState, RestoreStep, createRestoreMachine, step.
## Invariants
step performs no I/O; abortable and terminal phase sets gate transitions.