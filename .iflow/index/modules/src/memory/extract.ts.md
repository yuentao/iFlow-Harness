## Responsibility
从对话块构建记忆提取输入，并解析、去重、过滤模型候选。

## Coupled files
`shared/messages.js`、`shared/memory-format.js`、`src/memory/files.js`。

## Contract
导出 ExtractLimits、buildExtractionConversation、ParseCandidateOptions、parseCandidates、normalizeFact。

## Invariants
默认最多 5 条、置信度阈值 0.6；失败降级为空数组。