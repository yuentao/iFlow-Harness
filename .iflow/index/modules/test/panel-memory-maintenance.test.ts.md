## Responsibility
测试记忆维护适配器、调度器、空闲判定与跨窗口锁。
## Coupled files
MaintenanceScheduler、MaintenanceDeps、sha256、estimateMarkdownTokens、ChatPanel。
## Contract
覆盖 runNow、定时调度、锁 TTL、deps 文件列举与 curateMemoryNow 回复。
## Invariants
仅用假 deps 与临时目录；不读写真实 ~/.iflow。