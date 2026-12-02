# shared/restore-machine.ts

## Responsibility
Pure session-restore state machine: `step` maps (state, event) to (state, next action) with no side effects.

## Coupled files
- `src/panel/session-restore.ts` is the host that reads `next` and performs I/O.

## Contract
Exports `RestorePhase`, `RestoreNext`, `RestoreEvent`, `RestoreMachineState`, `RestoreStep`, `createRestoreMachine()`, `step(state, event)`.

## Invariants
Abort requests are honoured only at CP1–CP4 (`*_OK` events). After `INDEX_OK` an abort is ignored. Terminal phases are sticky.
