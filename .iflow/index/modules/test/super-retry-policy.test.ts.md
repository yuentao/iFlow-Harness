## Responsibility
验证 `shouldRetrySuperFailure` 的失败重试决策边界。
## Coupled files
## Contract
仅 retryable 且 attempts < maxAttempts 重试；覆盖四类失败、上限边界、非有限数。
## Invariants
terminal/blocked/interrupted 永不重试；maxAttempts<=0 或非有限数保守不重试。