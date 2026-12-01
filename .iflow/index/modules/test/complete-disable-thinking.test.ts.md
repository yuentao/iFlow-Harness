## Responsibility
验证内部补全的禁用思考 extra body 与流式回退、合并行为。

## Coupled files
依赖 vitest 与 node:http/net；覆盖 complete 与 internal-completion 模块。

## Contract
覆盖 deepMergeExtraBody、streamChatCompletion、createInternalCompletion、两个禁用思考常量。

## Invariants
假网关记录请求体；首次调用失败时第二次调用可成功；禁用思考标记不污染正文。