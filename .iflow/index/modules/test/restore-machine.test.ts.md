## Responsibility
恢复状态机纯逻辑回归：只验证 `(state, event) → (state, next)`，不起 CLI、不碰 store。

## Coupled files
- `shared/restore-machine.ts`

## Contract
导入 `createRestoreMachine`、`step` 及类型 `RestoreEvent`/`RestoreMachineState`/`RestoreStep`。本地 `drive()` 折叠事件序列。

## Invariants
