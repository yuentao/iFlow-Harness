## Responsibility
Tests checkpoint index and transcript persistence: write ordering, gc skipping, serialization, and rejected promises.

## Coupled files
`src/panel/checkpoint-service.ts`, `src/panel/session-persistence.ts`, `src/panel/checkpoints.ts`, `shared/messages.ts`

## Contract
Exercises `enforceCheckpointRetention`, `persistCheckpointIndex`, `gcSession`, and `serializeTranscript`.

## Invariants
Index write failure skips gc; success writes index before gc; writes share a serial chain; temp names use pid+seq.