## Responsibility
管理 .iflow/knowledge 知识库构建：源文件差异对比、清单解析、托管区块维护与摘要提示词生成。

## Coupled files
摘要未显示仓库内相对导入路径。

## Contract
导出 KNOWLEDGE_DIR、diffKnowledgeSources、parseKnowledgeManifest、setManagedKnowledgeBlock、buildKnowledgePrompt 等。

## Invariants
以 normalizeRel 规范相对路径对比变更；托管导入块由 MANAGED_START 与 MANAGED_END 界定。