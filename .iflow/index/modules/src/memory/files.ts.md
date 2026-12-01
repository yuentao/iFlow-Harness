## Responsibility
记忆文件底层工具：路径解析、事实条目增删解析、sha256 指纹与原子写入。

## Coupled files
- src/memory/service.ts
- src/memory/maintenance-meta.ts
- src/memory/maintenance-scheduler.ts

## Contract
导出 MEMORY_MARKER、appendFact、parseFacts、deleteFacts、sha256、readIfExists、writeAtomic、isWithin。

## Invariants
事实仅写入 MEMORY_MARKER 区块。写入先落临时文件再原子替换。isWithin 校验路径归属。