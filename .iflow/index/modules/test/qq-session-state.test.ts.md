## Responsibility
验证 QQ 任务投影 reducer 的初始状态、整表替换、插入与删除。

## Coupled files
依赖 `../shared/messages`、`../shared/session-state`、`vitest`。

## Contract
覆盖 `initialSessionState`、`newSessionState`、`setQqTasks`、`upsertQqTask`、`removeQqTask`。

## Invariants
新任务从尾部追加；会话切换保留 `qqTasks`；返回下标与顺序稳定。