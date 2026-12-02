## Responsibility
Tests QQ discard guards, force/terminal discard, cancellation, stickiness, prune, redaction, resend and clock.
## Coupled files
Imports `./qq-service.fixtures.js`, `../src/qq/service.js`, `../shared/qq-task.js`.
## Contract
Uses MemoryStore, makeService, seedTask, lastTask, startRunningTask; progress-slot constant; commitStatus.
## Invariants
Non-terminal discard needs stop; --force reports lost changes; discarded is terminal; status commit is sticky.