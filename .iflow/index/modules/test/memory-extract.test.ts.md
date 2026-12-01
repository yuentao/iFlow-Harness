## Responsibility
覆盖 `extract` 的对话摘录、候选解析与事实归一化。

## Coupled files
`src/memory/extract.js`、`shared/messages.js`。

## Contract
`buildExtractionConversation` 保留最近用户/助手文本并跳过工具块；`parseCandidates` 校验 JSON 字段。

## Invariants
超长块按预算截尾；系统通知与纯工具记录返回空；短、长、低置信与重复候选被丢弃。