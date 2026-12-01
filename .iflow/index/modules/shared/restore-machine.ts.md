## Responsibility
Pure session-restore state machine. Maps state and event to a side-effect-free next action.
## Coupled files
- `src/panel/session-restore.ts`
## Contract
Exports RestorePhase, RestoreNext, RestoreEvent, RestoreMachineState, RestoreStep, createRestoreMachine, step.
## Invariants
Terminal phases are sticky. Abort requests are honored only through CP1-CP4; after INDEX_OK they are ignored.