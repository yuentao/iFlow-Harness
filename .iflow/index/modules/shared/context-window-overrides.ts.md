## Responsibility
上下文窗口覆写行的解析、格式化、校验与归一化纯逻辑。
## Coupled files
`shared/context-window.js`（`normalizeModelId`）。
## Contract
导出 `parseContextWindowRow`、`formatContextWindowRow`、`validateContextWindowDraft`、`normalizeContextWindowRows` 及类型。
## Invariants
行格式 `模型名=纯token数`；模型名归一化；非正数或带单位值判无效；与宿主解析规则一致。