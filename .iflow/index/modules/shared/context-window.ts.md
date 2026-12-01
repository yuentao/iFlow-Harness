## Responsibility
上下文窗口与费用的内置表、覆写解析、来源解析和 token/费用估算。
## Coupled files
`shared/messages.js`（`ModelMetadataSource`、`SessionUsageUi`）。
## Contract
导出默认窗口、内置表/费用表、`normalizeModelId`、覆写解析、窗口/费用解析与估算函数。
## Invariants
默认窗口 32768；覆写键归一化后查找；来源优先级 user > profile > settings > builtin-table；非正 token 限制被忽略。