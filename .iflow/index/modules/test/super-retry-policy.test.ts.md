## Responsibility
约束 shouldRetrySuperFailure 的失败重试决策：仅 retryable 且 attempts 小于 maxAttempts 时重试。

## Coupled files
`shared/super-agent.ts`

## Contract
对 retryable、terminal、blocked、interrupted 四类失败与上限边界逐项断言布尔返回值。

## Invariants
非 retryable 类型在任何次数下不重试；上限为 0 或负数时不重试；非有限数入参不重试。
