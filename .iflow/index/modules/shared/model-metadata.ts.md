## Responsibility
构建模型上下文与价格检索查询及提示词，解析并校验模型元数据与新增计划。

## Coupled files
大纲存在相对导入（未展示完整解析路径）；依赖 JSON 提取辅助。

## Contract
导出 ModelMetadataEntry、MetadataAdditions 及 buildMetadataQueries、parseModelMetadata、planMetadataAdditions。

## Invariants
条目上限 80、模型 ID 上限 60、查询上限 30；上下文窗口限 1000..10000000，价格上限 1000。