## Responsibility
覆盖 `shouldRetrySuperFailure` 的失败重试决策约束。

## Coupled files
`shared/super-agent.ts`。

## Contract
仅当 `retryable` 且 `attempts < maxAttempts` 时重试；四类失败 × 上限边界全覆盖。

## Invariants
`terminal`、`blocked`、`interrupted` 在任何次数下都不重试。上限为 0 或负数、非有限数入参一律不重试。