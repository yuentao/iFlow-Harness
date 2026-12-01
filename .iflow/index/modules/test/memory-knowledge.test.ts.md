## Responsibility
覆盖 `knowledge` 的托管导入块、工作区摘要、知识提示词、增量差异与清单解析。

## Coupled files
`src/memory/knowledge.js`。

## Contract
`setManagedKnowledgeBlock` 仅替换 `MANAGED_START`/`MANAGED_END` 间内容；`readManagedKnowledgeImports` 去重导入。

## Invariants
重复设置不产生多个托管块；非导入行被忽略；生成 Markdown 去除代码围栏并限制长度。