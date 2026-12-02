## Responsibility
管理记忆文件读写、事实条目的解析/追加/删除与路径安全校验。

## Coupled files
被 src/memory/maintenance-meta.ts 与 src/memory/maintenance-scheduler.ts 引用。

## Contract
导出 MEMORY_MARKER、appendFact、parseFacts、deleteFacts、readIfExists、writeAtomic、isWithin、sha256 等。

## Invariants
appendFact/parseFacts 限定在 MEMORY_MARKER 区块内；writeAtomic 使用临时文件；isWithin 校验路径边界。