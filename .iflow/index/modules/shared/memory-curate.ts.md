## Responsibility
纯记忆策展引擎：解析托管事实、估算 token、生成并应用策展计划、计算调度时间。
## Coupled files
`shared/memory-format.ts` 提供规范化、围栏与归档段工具。
## Contract
导出 ManagedFact、CurationPlan、parseManagedFacts、planCuration、applyCurationPlan、shouldRunCuration、computeNextPlanAt。
## Invariants
托管段标记为 `## iFlow Added Memories`；解析跳过代码围栏；事实指纹由规范化文本计算。