## Responsibility
解析 ## iFlow Added Memories 事实条目，生成并应用去重与预算归档计划。

## Coupled files
shared/memory-format.ts（复用 normalizeFact 与围栏规则）

## Contract
导出 ManagedFact、CurationPlan 等类型及 parseManagedFacts、planCuration、applyCurationPlan 等函数。

## Invariants
仅作用于 ## iFlow Added Memories 区块；normalizeFactText 与 shared/memory-format.ts 保持一致。