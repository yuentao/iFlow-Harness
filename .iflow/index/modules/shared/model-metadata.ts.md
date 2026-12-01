## Responsibility
构建模型元数据检索查询与提示词，并解析返回的模型价格与上下文窗口。

## Coupled files
shared/json-extract.ts、shared/context-window.ts、shared/messages.ts、prompts/index.ts。

## Contract
导出 buildMetadataQueries、buildModelMetadataPrompt、parseModelMetadata 及三个上限常量。

## Invariants
条目 ≤80、模型 id ≤60、查询 ≤30；上下文窗口限 1e3–1e7，价格上限 1000。