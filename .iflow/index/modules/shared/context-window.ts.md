## Responsibility
模型上下文窗口与费用表定义及多来源解析模块，含模型名归一化与覆写解析。

## Coupled files
`shared/context-window-overrides.ts`

## Contract
导出 DEFAULT_CONTEXT_WINDOW(32768)、normalizeModelId、resolveContextWindowAuthority、estimateCost 等。

## Invariants
normalizeModelId 取最后一个 / 后段；authority 来源为 user/profile/settings/builtin-table。