## Responsibility
Defines QQ task records, policies, results, and task creation.
## Coupled files
shared/super-agent.ts
## Contract
Exports createQqTask, makeIdempotencyKey, findQqTaskForSuperSession, and QQ task types.
## Invariants
Task IDs use base36 randomness; idempotency keys combine adapter and message ID.