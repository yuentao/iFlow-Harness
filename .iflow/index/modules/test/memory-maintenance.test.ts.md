## Responsibility
测试 runMaintenance 的去重、备份、事件日志、冲突与令牌预算。
## Coupled files
耦合 runMaintenance、MaintenanceConflictError、estimateMarkdownTokens、sha256；使用 vitest 与 node:fs。
## Contract
覆盖 MaintenanceDeps、MemoryScope、写入哈希校验与 memory-backups/events.ndjson。
## Invariants
固定 now 2026-11-24T00:00:00.000Z；临时目录清理；重复事实归一化去重。