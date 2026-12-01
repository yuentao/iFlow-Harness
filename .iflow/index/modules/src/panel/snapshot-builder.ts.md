## Responsibility
纯函数组装 WebView 的 `snapshot` 或 `blockPatch` 消息。

## Coupled files
`src/panel/store.ts` 调用该构建器生成快照。

## Contract
导出 `buildSnapshotMessage`、`SnapshotBuilderInput`、`SnapshotBuilderResult`。

## Invariants
不导入 `vscode`；无可变状态；锚点完整且版本连续时走增量尾片。