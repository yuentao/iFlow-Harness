## Responsibility
纯函数组装两种 WebView 消息：完整 snapshot 或增量 blockPatch。

## Coupled files
src/panel/store.ts 调用 buildSnapshotMessage；类型取自 shared/messages.js。

## Contract
导出 buildSnapshotMessage、SnapshotBuilderInput、SnapshotBuilderResult；返回消息与需采纳的 P-1 锚点。

## Invariants
不导入 vscode 且无可变状态；anchorIntact 与 webviewSynced 决定尾部切片；版本按 pre-stamp 比较。