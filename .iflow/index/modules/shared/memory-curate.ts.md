## Responsibility
纯函数记忆整理引擎：解析 `## iFlow Added Memories`，指纹、估算 token、规划并应用丢弃/合并/归档。
## Coupled files
`shared/memory-format.ts`（复用 `normalizeFact`、fence 状态）。
## Contract
导出 `ManagedFact`、`CurationPlan`、`parseManagedFacts`、`planCuration`、`applyCurationPlan`、`shouldRunCuration`、`computeNextPlanAt`。
## Invariants
只改托管区；围栏内不解析；归档受预算与使用次数约束；计划可重复应用。