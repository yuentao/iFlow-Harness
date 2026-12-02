# shared/context-window.ts

## Responsibility
模型上下文窗口与费用的解析表与解析函数：内置表、覆写、来源优先级与成本估算。

## Coupled files

## Contract
- `DEFAULT_CONTEXT_WINDOW = 32768`；`CONTEXT_WINDOW_TABLE`、`COST_TABLE` 为内置查找表。
- `normalizeModelId(modelId)`: 去最后一个 `/` 前缀并小写。
- `parseContextWindowOverrides` / `parseCostTable`: 解析用户覆写行。
- `resolveContextWindow` / `resolveCost` / `estimateCost`：解析并估算。
- `resolveContextWindowWithSource` / `resolveCostWithSource` / `resolveContextWindowAuthority`: 报告来源（`user`/`profile`/`settings`/`builtin-table`）。

## Invariants
