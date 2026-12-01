## Responsibility
`cleanupBatch` 宿主侧回执测试：串行清理、整批只发一条按真实聚合结果措辞的汇总 toast、单个 `cleanup` 回执保持不变。

## Coupled files
`src/panel/panel.js`、`test/vscode-stub.js`

## Contract
以 `CleanupResult` 桩注入 `cleanup`，断言 toast 级别与文案，并以 `superAgent` 类型消息触发批量动作。

## Invariants