## Responsibility
宿主会话存储：持有 SessionState，应用协议事件与 shared reducer，节流推送快照。

## Coupled files
src/panel/snapshot-builder.ts（buildSnapshotMessage）；shared/messages.js、shared/session-state.js、shared/error-advice.js。

## Contract
导出 SessionStore；负责 prompt、审批、diff、super 结果与 toast 的状态变更入口。

## Invariants
状态只经 shared reducer 变更；快照按节流推送；toastId 单调递增。