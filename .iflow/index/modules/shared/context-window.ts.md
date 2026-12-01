## Responsibility
模型上下文窗口与价格的查表、覆写解析及来源判定。

## Coupled files
`shared/messages.ts`

## Contract
导出 `DEFAULT_CONTEXT_WINDOW`、`CONTEXT_WINDOW_TABLE`、`COST_TABLE`、`normalizeModelId`、`resolveContextWindow`、`resolveCost`、`estimateCost`、`resolveContextWindowWithSource`、`resolveContextWindowAuthority`、`resolveCostWithSource`。

## Invariants
默认窗口 32768；模型名去掉最后一个 `/` 前缀并小写；用户覆写优先于内置表。