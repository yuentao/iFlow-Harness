## Responsibility
构建模型元数据查询与提示词，解析并校验模型元数据，规划元数据增量。
## Coupled files
`shared/json-extract.ts` 的 `digObject` 用于解析原始 JSON。
## Contract
导出 `ModelMetadataEntry`、`buildMetadataQueries`、`buildModelMetadataPrompt`、`parseModelMetadata`。
## Invariants
条目上限 80、模型 ID 60、查询 30；上下文窗口 1,000–10,000,000；价格上限 1,000；条目需来源接地。