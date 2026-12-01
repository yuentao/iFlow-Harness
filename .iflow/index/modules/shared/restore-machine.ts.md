## Responsibility
Pure session-restore state machine mapping (state, event) to the next action without performing side effects.

## Coupled files
File comment ties the chain to src/panel/session-restore.ts.

## Contract
Exports createRestoreMachine(), step(state, event) => RestoreStep and the Restore* types.

## Invariants
step performs no I/O; abortable and terminal phase sets gate the transitions.