## Responsibility
测试 `shared/context-window.js` 的模型名归一化、窗口/成本解析与估算。
## Coupled files
`shared/context-window.js`。
## Contract
覆盖 normalizeModelId、parseContextWindowOverrides、resolveContextWindow、resolveCost、estimateCost。
## Invariants
覆写优先于内建表；无效条目被丢弃且不影响其余；成本按输入/输出单价估算。