## Responsibility
直连网关的流式 chat completion，解析 SSE、累计文本与推理内容，并处理超时、停滞、取消和空内容。
## Coupled files
src/acp/jsonrpc.ts, src/acp/models-query.ts
## Contract
导出 streamChatCompletion、parseSseLine、normalizeCompletionsUrl、deepMergeExtraBody 及 CompletionResult/CompletionOptions。
## Invariants
取消的 partial 不 salvage；reasoning-only 200 不提升为答案；httpStatus 仅非 2xx 设置。