## Responsibility
Vitest suite for QqService command handling, status listing, short-id resolution, help and refresh receipts.

## Coupled files
test/qq-service.fixtures.js, shared/qq-task.js

## Contract
No exports; uses makeService, MemoryStore, seedTask, inbound, waitFor and lastTask to drive /qq commands and actions.

## Invariants
Status shows latest five by updatedAt; short ids resolve uniquely; ambiguous or unknown ids return readable errors.