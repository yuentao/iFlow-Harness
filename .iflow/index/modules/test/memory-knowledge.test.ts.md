## Responsibility
覆盖 `src/memory/knowledge` 的托管知识块、摘要、增量提示词与 manifest。

## Coupled files
无外部文件耦合；摘要输入为内联文件列表。

## Contract
`setManagedKnowledgeBlock` 仅增删改托管区块；`sanitizeGeneratedMarkdown` 去围栏并限长。

## Invariants
托管块内导入去重；`MANAGED_START` 在结果中最多出现一次。