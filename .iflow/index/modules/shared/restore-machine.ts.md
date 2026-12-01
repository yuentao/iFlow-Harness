## Responsibility
定义会话恢复的纯状态机；`step` 将状态与事件映射为下一步动作。

## Coupled files
宿主使用方：`src/panel/session-restore.ts`。

## Contract
导出 `RestorePhase`、`RestoreNext`、`RestoreEvent`、`RestoreMachineState`、`RestoreStep`、`createRestoreMachine`、`step`。

## Invariants
中止仅在 CP1-CP4 前生效；`INDEX_OK` 后进入 `committing` 并忽略中止；终态粘滞。