## Responsibility
模型上下文窗口与价格的查表、覆写解析及带来源的权威解析。

## Coupled files
- shared/messages.ts — ModelMetadataSource、SessionUsageUi 类型来源。

## Contract
导出 resolveContextWindow、resolveContextWindowAuthority、resolveCost、estimateCost 与 normalizeModelId。

## Invariants
未命中时回退 32768；覆写优先于内置表；权威来源顺序为 user、profile、settings、builtin-table。
