## Responsibility
模型元数据流程：构造检索词与提示词、解析模型 JSON、按来源接地校验后规划落地。

## Coupled files
`shared/json-extract.ts` 提供 digObject。

## Contract
导出 buildMetadataQueries、buildModelMetadataPrompt、parseModelMetadata、planMetadataAdditions 与 MODEL_METADATA_MAX_ENTRIES / MODEL_METADATA_MAX_MODEL_IDS / MODEL_METADATA_MAX_QUERIES。

## Invariants
上限 80 条目 / 60 个模型 ID / 30 条检索词；窗口限 1_000–10_000_000；价格仅认美元且排除周期性计费。
