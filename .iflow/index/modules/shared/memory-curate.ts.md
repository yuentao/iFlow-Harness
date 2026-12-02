## Responsibility
记忆整理引擎：解析 `## iFlow Added Memories` 托管区，按指纹去重并在 token 预算内合并、归档。

## Coupled files
`shared/memory-format.ts` 提供 normalizeFact、createFenceState 与 advanceFence。

## Contract
导出 ManagedFact、CurationAction、CurationPlan、parseManagedFacts、estimateMarkdownTokens、planCuration、applyCurationPlan、shouldRunCuration、computeNextPlanAt、factFingerprint、normalizeFactText。

## Invariants
围栏内的 `-` 行不算事实；托管区之外的文本不改动；applyCurationPlan 只按 plan 的行号与动作重写。
