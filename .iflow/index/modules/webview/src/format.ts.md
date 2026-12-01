## Responsibility
Webview 纯格式化助手：token、成本、时间与状态标签字符串投影。

## Coupled files
`webview/src/i18n.ts`、`shared/messages`、`shared/super-agent`、`shared/super-board`。

## Contract
导出 `fmtTokens`、`formatCost`、`formatCostPrecise`、`formatTime`、`scopeLabel`、`assetKindLabel`、`diagnosticKindLabel`、`mcpStatusLabel`、`superStatusLabel`、`failureKindLabel`、`turnStatusLabel`。

## Invariants
迁移调用点时保持输出字节不变；`t()` 的 key 是中文源串。
