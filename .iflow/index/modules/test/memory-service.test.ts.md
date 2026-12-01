## Responsibility
测试 MemoryService 的状态推送、文件编辑、冲突、注入上下文与提取流程。
## Coupled files
耦合 MemoryService、MemoryConflictError、createBackup、MEMORY_MARKER；使用 vitest 与 shared/messages。
## Contract
覆盖 memoryState、memorySaved、injectedContextItems、buildExtractionInput、rewriteFacts、archiveFacts、restoreFromBackup。
## Invariants
临时目录清理；冲突返回错误；备份路径可恢复。