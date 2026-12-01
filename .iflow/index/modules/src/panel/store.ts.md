# src/panel/store.ts

## Responsibility
持有宿主侧 SessionState，通过共享 reducer 应用协议事件并向 WebView 节流推送快照。

## Coupled files
src/panel/snapshot-builder.ts

## Contract
导出 SessionStore 类，封装提示发起、审批与问题状态更新、工具回滚及快照构建调用。

## Invariants
通过 buildSnapshotMessage 生成快照负载，并维护单调递增 toastSeq 与区块版本状态。