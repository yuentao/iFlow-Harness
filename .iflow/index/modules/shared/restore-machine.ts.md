## Responsibility
Provides a pure session-restore state machine.
## Coupled files
src/panel/session-restore.ts
## Contract
Exports restore phase/event/state/step types, createRestoreMachine, and step.
## Invariants
step maps state and event to state plus next action; abortable and terminal phases are explicit.