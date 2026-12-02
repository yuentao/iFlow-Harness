## Responsibility
Shared QQ service test fixtures: in-memory store, host spies, config, service factory, seeds and wait helpers.
## Coupled files
Imports `../src/qq/service.js`, `../src/qq/store.js`, `../src/qq/config.js`, `../shared/qq-task.js`.
## Contract
Exports MemoryStore, makeService, inbound, SEED_BASE, seedTask, waitFor, summaryChunks, lastTask, startRunningTask.
## Invariants
MemoryStore clones records and prunes terminal tasks by age; host spies record delivered, notes, dispatches and lifecycle calls.