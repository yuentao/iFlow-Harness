## Responsibility
恢复状态机纯逻辑回归：只验证 `(state, event) → (state, next)`。

## Coupled files
`shared/restore-machine.js`。

## Contract
驱动 `NORMAL_FLOW` 从 Preparing 到 Settled，并覆盖 abort、失败、DISPOSE 等事件。

## Invariants
终态粘性；RESTORE_REQUEST 之前的过期 abort 不放弃后续恢复；已提交阶段忽略 abort。