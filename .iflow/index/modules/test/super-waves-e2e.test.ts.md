## Responsibility
Super Agent 委派波次端到端解析：依赖链、batch 字段、悬空依赖错误。

## Coupled files
被测 super-agent 共享模块与 vitest。

## Contract
parseSuperDelegationPayload 解析任务；planSuperWaves 按依赖或批次分波。

## Invariants
依赖链分两波；batch 8 晚于 batch 3；悬空依赖返回块级错误且无可派发任务。