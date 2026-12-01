## Responsibility
内部纯文本任务共用的 completion 工厂，按 baseUrl 与 model 锁存禁用 thinking 的请求形状。
## Coupled files
src/acp/complete.ts, src/acp/models-query.ts
## Contract
导出 createInternalCompletion、THINKING_DISABLED_EXTRA_BODY、DISABLE_THINKING_EXTRA_BODY 及选项/调用类型。
## Invariants
4xx 或 empty-content 推进下一形状；transport/timeout 保持当前形状；salvageFromReasoning 默认 false。