## Responsibility

宿主侧回归测试：批量清理回执，覆盖看板「清理已结束」的汇总 toast。

## Coupled files

`src/panel/panel.ts`
`test/vscode-stub.ts`

## Contract

构造 `ChatPanel` 与假 `PanelServices`。断言 `cleanupBatch` 串行清理、整批只发一条汇总 toast、单个 `cleanup` 回执保持原样。

## Invariants

汇总 toast 按真实聚合结果措辞：全部成功 / 部分失败 / 分支保留。失败绝不谎报成功。
