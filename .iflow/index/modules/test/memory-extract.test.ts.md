## Responsibility
单元测试 `src/memory/extract.js` 的对话摘录构建与候选事实解析校验。

## Coupled files
`src/memory/extract.js`
`shared/messages.js`

## Contract
覆盖 `buildExtractionConversation`、`parseCandidates`、`normalizeFact`。断言工具块与系统提示被跳过，超长块按预算截尾。

## Invariants
解析丢弃过短、过长、低置信度与重复候选。纯工具对话摘录返回空串。