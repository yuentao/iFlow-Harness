## Responsibility
纯恢复状态机，映射 (state,event) 到下一步动作，无 VSCode/宿主依赖。

## Coupled files
`src/panel/session-restore.ts` 按 `next` 执行 I/O 并回报事件。

## Contract
导出 `createRestoreMachine`、`step`、`RestorePhase`、`RestoreNext`、`RestoreEvent`、`RestoreMachineState`、`RestoreStep`。

## Invariants
仅 CP1–CP4 可中止；`committing` 后忽略中止；终态粘滞。