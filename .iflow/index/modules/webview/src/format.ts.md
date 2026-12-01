## Responsibility
webview 纯格式化助手：token 数、成本、时间与各类状态/类型标签字符串。

## Coupled files
webview/src/i18n.ts

## Contract
导出 fmtTokens、formatCost、formatCostPrecise、formatTime、scopeLabel、assetKindLabel、diagnosticKindLabel、mcpStatusLabel、superStatusLabel、failureKindLabel、turnStatusLabel。

## Invariants
标签经 webview/src/i18n.ts 的 t() 输出；迁移调用点时须逐字节保留原有输出。
