## Responsibility
验证模型元数据查询、提示词、解析与合并逻辑。

## Coupled files
无直接耦合文件；通过导入的模型元数据函数交互。

## Contract
覆盖 buildMetadataQueries、buildModelMetadataPrompt、parseModelMetadata、planMetadataAdditions 及上限常量。

## Invariants
查询按模型去重并含市场查询；解析截断到上限；价格与上下文窗口经校验。