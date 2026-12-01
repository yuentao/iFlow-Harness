## Responsibility
宿主侧 `SessionState` 存储、协议事件归约与节流快照推送。

## Coupled files
`src/panel/snapshot-builder.ts` 构建快照与增量补丁。

## Contract
导出 `SessionStore`；处理用户提示、审批、工具结果与 super 动作。

## Invariants
状态经共享 reducer 更新；快照经节流推送；块版本用于增量补丁。