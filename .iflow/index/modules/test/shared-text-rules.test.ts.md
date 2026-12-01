## Responsibility
回归共享文本规则：围栏解析、事实归一化、URL/模型/凭据/脱敏/错误分类。

## Coupled files
`shared/memory-format.js`、`shared/memory-curate.js`、`src/memory/backup.js`、`src/memory/service.js`。

## Contract
覆盖 advanceFence、appendArchivedSection、normalizeFact、createBackup、MemoryService 消息。

## Invariants
短围栏不能关闭长围栏；备份失败路径可控；临时目录测试后清理。