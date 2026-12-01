## Responsibility
测试 `DiffView` 大文件差异的滑动窗口渲染与折叠行为。
## Coupled files
`webview/src/components/DiffView`、`webview/src/store`、`webview/src/i18n`。
## Contract
断言 `[data-diff-row]` 数量有界、绝对行号正确、按钮触发折叠。
## Invariants
全文件或压缩差异保持原始前缀行为；行号与文本正确。