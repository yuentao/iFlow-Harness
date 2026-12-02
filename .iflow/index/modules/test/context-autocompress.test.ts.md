## Responsibility
覆盖面板空闲自动压缩：maybeAutoCompressOnIdle 注入压缩提示与 gate、ceiling 门控。

## Coupled files
`src/panel/panel.js`、`shared/messages.js`、`test/vscode-stub.js`。

## Contract
stub ExtensionContext 与 watchers；fake 客户端捕获 prompt；断言 compressCalls 与 usage。

## Invariants
断言用户文本前剥离 `[child session board]` 看板快照；压缩完成后进入下一轮 followup。