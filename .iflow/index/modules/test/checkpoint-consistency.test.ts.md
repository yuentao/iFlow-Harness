## Responsibility
Regression tests checkpoint index and transcript persistence consistency.
## Coupled files
`src/panel/checkpoint-service.js`; `src/panel/session-persistence.js`; `test/checkpoint-consistency.test.ts`.
## Contract
Uses temp storage, prototype spies, and service deps; asserts index writes, gc ordering, and temp cleanup.
## Invariants
Index write failure skips gc. Success persists index before gc. Concurrent transcript writes use unique temp names.