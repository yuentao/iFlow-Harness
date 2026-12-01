## Responsibility
测试 `shared/context-window-overrides` 的覆写行解析、校验、归一化与格式化。
## Coupled files
`shared/context-window-overrides`。
## Contract
覆盖 parseContextWindowRow、validateContextWindowDraft、normalizeContextWindowRows、formatContextWindowRow。
## Invariants
带单位值判为无效；不可解析行逐字保留；模型名归一化。