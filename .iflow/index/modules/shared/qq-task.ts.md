## Responsibility
QQ task model and factory: task records, policies, correlation, results and idempotency keys.

## Coupled files
Imports Block, QqTaskUi and TurnChangeUi from ./messages.js and SuperIntegration from ./super-agent.js.

## Contract
Exports createQqTask, makeIdempotencyKey(adapter, msgId), findQqTaskForSuperSession and the QqTask type family.

## Invariants
Task ids embed random base36 characters; idempotency keys pair adapter name and message id.