## Responsibility
验证流式补全在仅收到 reasoning delta 时报告 empty-content；salvageFromReasoning 从思考中挽救 JSON 或纯文本。

## Coupled files
`src/acp/complete.ts`、`src/acp/models-query.ts`

## Contract
覆盖 streamChatCompletion 与 parseSseLine；用例区分 SALVAGE 与 LEGACY 选项，断言半截 JSON 与思考文本行为。

## Invariants
afterEach 关闭全部 openServers。本地 http SSE 服务器，不依赖外部网关。