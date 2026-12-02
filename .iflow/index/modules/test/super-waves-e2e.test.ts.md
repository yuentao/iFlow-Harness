## Responsibility
端到端解析测试：委派载荷解析后由 `planSuperWaves` 按依赖链/批次分波，悬空依赖返回块级错误。

## Coupled files
`shared/super-agent.ts`

## Contract
导入 `parseSuperDelegationPayload`、`planSuperWaves`；vitest describe/it/expect。

## Invariants
依赖链解析后分两波，`taskWave` 逐任务映射。`batch` 字段经解析后按批次分波。悬空依赖时 `parsed.ok` 为 false 且不产出可派发任务。