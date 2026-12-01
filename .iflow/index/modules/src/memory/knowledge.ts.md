## Responsibility
知识库文档维护：扫描工作区、比对源变化、生成提示词与托管导入块。

## Coupled files

## Contract
导出 buildKnowledgeSources、diffKnowledgeSources、parseKnowledgeManifest、setManagedKnowledgeBlock、buildKnowledgePrompt。

## Invariants
托管区块由 MANAGED_START 与 MANAGED_END 包裹。清单解析失败返回 null。生成内容经 sanitizeGeneratedMarkdown 清洗。