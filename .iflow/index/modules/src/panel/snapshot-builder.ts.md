# src/panel/snapshot-builder.ts

## Responsibility
纯函数组装向 WebView 推送的完整 snapshot 或增量 blockPatch 线协议消息。

## Coupled files
src/panel/store.ts

## Contract
导出 buildSnapshotMessage、SnapshotBuilderInput 与 SnapshotBuilderResult。

## Invariants
严禁导入 vscode 或持有可变状态；仅当数组引用与 blockVersion 连续时走增量路径。