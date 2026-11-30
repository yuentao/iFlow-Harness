## Responsibility
Defines QQ task models and creates tasks with idempotency keys and generated IDs.
## Coupled files
No coupled repo path confirmed from the provided outline.
## Contract
Exports QQ task types, `makeIdempotencyKey`, `createQqTask`, and super-session lookup helper.
## Invariants
Task IDs use 6 base36 random chars; idempotency keys combine adapter and message ID.