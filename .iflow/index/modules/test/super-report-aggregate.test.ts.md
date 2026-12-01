## Responsibility
验证 `buildSuperReportPrompt` 的 wave 分组、头部 counts/usage 摘要与失败简述。
## Coupled files
## Contract
断言汇报按 wave 分组、汇总 tokens/usage、lastError.kind 简述；pendingCount 三支结尾语义保持。
## Invariants
pendingCount>0 时不做最终汇报；finalOverride 强制最终汇报。