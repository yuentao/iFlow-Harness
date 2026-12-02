## Responsibility
Vitest suite for QqService capacity and race behavior under blocked saves, duplicate questions and idempotency bounds.

## Coupled files
src/qq/service.js, src/qq/store.js, src/qq/adapter/types.js, shared/qq-task.js

## Contract
No exports; uses MemoryStore.blockNextSave and internal views to exercise forwardQuestionToTask and forwardMainTaskQuestion.

## Invariants
Concurrent forwards do not duplicate tasks; stale question handling and idempotency/recent-outbound bounds are asserted.