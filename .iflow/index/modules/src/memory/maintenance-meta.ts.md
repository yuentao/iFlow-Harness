## Responsibility
维护记忆条目的旁路元数据（首次/最近观测时间与使用次数），存储于 memory-maintenance/meta.json。

## Coupled files
依赖 src/memory/files.ts 的 readIfExists、sha256、writeAtomic。

## Contract
导出 factFingerprint、loadMeta、saveMeta、touchFact、pruneMeta、MemoryMaintenanceMeta（version: 1）。

## Invariants
factFingerprint 先经 normalizeFact 再 sha256；元数据独立于记忆文件保存，避免污染上下文。