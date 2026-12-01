## Responsibility
覆盖 shouldRetrySuperFailure 的失败重试决策边界。

## Coupled files
shared/super-agent.js

## Contract
四类失败与上限边界全覆盖；非有限数入参保守返回 false。

## Invariants
仅 retryable 且 attempts < maxAttempts 重试；terminal/blocked/interrupted 不重试。