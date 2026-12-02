## Responsibility
用本地假网关验证禁用思考的 extra body 合并、流式补全、createInternalCompletion 回退与思考内容不污染结果。

## Coupled files
`src/acp/complete.ts`、`src/acp/internal-completion.ts`、`src/acp/models-query.ts`

## Contract
覆盖 deepMergeExtraBody、streamChatCompletion、createInternalCompletion、DISABLE_THINKING_EXTRA_BODY、THINKING_DISABLED_EXTRA_BODY。

## Invariants
afterEach 关闭全部 openServers。每个用例只连 127.0.0.1 本地服务，无外部网络依赖。