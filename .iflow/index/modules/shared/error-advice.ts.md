## Responsibility
将原始错误消息分类为结构化下一步建议。
## Coupled files
`shared/messages.js`（`ErrorAdviceUi`）；`shared/error-patterns.js`（`CONTEXT_OVERFLOW_RE`、`RATE_LIMIT_RE`）。
## Contract
导出 `classifyErrorAdvice(message)`；返回 `ErrorAdviceUi | null`。
## Invariants
顺序为 CLI 缺失、overflow/rateLimit、auth/model、network；未知返回 null；模式来自 `shared/error-patterns.js`。