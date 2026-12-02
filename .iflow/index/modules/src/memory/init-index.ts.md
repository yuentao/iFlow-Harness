## Responsibility
提供 .iflow/index 索引构建工具：文件过滤、符号/依赖提取、批次切分、信封解析与托管指针读取。

## Coupled files
摘要未显示仓库内相对导入路径。

## Contract
导出 INDEX_DIR、filterIndexFiles、extractSymbols、extractDependencies、parseIndexEnvelope 等。

## Invariants
批次上限 ENRICH_BATCH_MAX_FILES 为 8、CHARS 为 48_000；validateIndexCardPath 与 resolveIndexPath 校验索引路径。