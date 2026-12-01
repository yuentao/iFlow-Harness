## Responsibility
纯逻辑回归恢复状态机，验证 (state,event) → (state,next)。

## Coupled files

## Contract
覆盖正常流程 Preparing→Probing→Loading→Rebuilding→Indexing→Committing→Settled 及异常事件。

## Invariants
终态粘性；过期 abort 不放弃后续恢复；特定阶段 abort 被忽略。