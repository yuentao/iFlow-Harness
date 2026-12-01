## Responsibility
Pure logic regression for restore state machine transitions.

## Coupled files
shared/restore-machine.js.

## Contract
Drives createRestoreMachine and step through restore events. Asserts phase and next.

## Invariants
Terminal state is sticky. Stale abort before RESTORE_REQUEST is ignored. Abort during committing is ignored.