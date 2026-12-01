## Responsibility
模型元数据采集：生成查询与提示、解析响应、规划增量合并。
## Coupled files
`shared/json-extract.js`（导入 `digObject`）。
## Contract
导出 `buildMetadataQueries`、`buildModelMetadataPrompt`、`parseModelMetadata`、`planMetadataAdditions` 与上限常量。
## Invariants
上限 80 条、60 个模型 ID、30 个查询；上下文窗口 1,000–10,000,000；价格 ≤1,000；条目须有来源佐证。