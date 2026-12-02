# test/context-autocompress.test.ts

## Responsibility
面板自动压缩与相关门控的集成测试：空闲压缩、followup 门控、ceiling 行为，断言压缩注入的 prompt 与 toast。

## Coupled files
`src/panel/panel.ts`、`shared/messages.ts`、`test/vscode-stub.ts`

## Contract
`makeContext(storageDir)` 提供 ExtensionContext；`makeWatchers()` 构造 `PanelServices["watchers"]`；`userText(raw)` 剥离 `[child session board]` 前缀。

## Invariants
`ChatPanel` 通过 `PanelInternals`/`GateInternals`/`CeilingInternals` 类型探针调用内部方法；`compressCalls` 记录压缩入参。
