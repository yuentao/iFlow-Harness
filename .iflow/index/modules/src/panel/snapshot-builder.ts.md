## Responsibility
纯函数组装推送给 WebView 的 `snapshot` 或增量 `blockPatch` 消息，含锚点判定与尾部切片。

## Coupled files
`shared/messages.ts`、`src/panel/store.ts`

## Contract
导出 `buildSnapshotMessage` 与 `SnapshotBuilderInput`、`SnapshotBuilderResult`；返回消息与推送后应采用的锚点。

## Invariants
不导入 `vscode`；无可变状态；递增路径与前一版本号比较，调用方先行写回 `blockVersion`。