# shared/restore-machine.ts

## Responsibility
Pure session-restore state machine mapping RestoreEvent to RestorePhase and RestoreNext actions.

## Coupled files
No runtime imports; models restore chain from src/panel/session-restore.ts.

## Contract
Exports createRestoreMachine, step, RestorePhase, RestoreNext, RestoreEvent, RestoreMachineState, RestoreStep.

## Invariants
Terminal phases stick; abort requests only cancel at CP1-CP4 *_OK checkpoints before committing.