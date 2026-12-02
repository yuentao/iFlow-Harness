## Responsibility
Pure session-restore state machine. Exposes phase/next/event types, state factory, and step reducer.

## Coupled files
Consumed by `src/panel/session-restore.ts`, which performs side effects from `next` actions.

## Contract
`createRestoreMachine()` initializes state; `step(state, event)` returns next state and action.

## Invariants
Only CP1–CP4 `*_OK` events can abandon. After CP4 an abort request is ignored; terminal phases are sticky.