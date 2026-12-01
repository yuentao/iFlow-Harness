## Responsibility
测试 runMaintenance 的记忆整理、去重、备份、事件日志与冲突处理。
## Coupled files
shared/memory-curate.js; shared/messages.js; src/memory/files.js; src/memory/maintenance.js
## Contract
覆盖 MaintenanceConflictError、estimateMarkdownTokens、sha256 与备份/事件记录。
## Invariants
使用 Fake deps 和临时 home；断言写入哈希、重复事实去重、事件 NDJSON。