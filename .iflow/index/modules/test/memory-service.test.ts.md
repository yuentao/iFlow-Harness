## Responsibility
测试 MemoryService 的记忆状态、保存、冲突、注入上下文与备份恢复。
## Coupled files
shared/messages.js; src/memory/service.js; src/memory/backup.js; src/memory/files.js
## Contract
覆盖 MemoryConflictError、MemoryServiceOptions、injectedContextItems、rewriteFacts、archiveFacts。
## Invariants
使用临时 home/root；断言 memoryState/memorySaved 消息；校验备份与恢复。