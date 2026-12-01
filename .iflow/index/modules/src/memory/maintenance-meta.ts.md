## Responsibility
记忆整理旁路元数据：记录事实首次/最近出现时间与使用次数，不改动记忆文件本体。

## Coupled files
- src/memory/files.ts
- src/memory/maintenance.ts

## Contract
导出 emptyMeta、maintenanceDir、maintenanceMetaPath、factFingerprint、loadMeta、saveMeta、touchFact、pruneMeta。

## Invariants
事实键为 normalizeFact 后的 sha256。损坏或未知版本文件回退为空元数据。保存走 writeAtomic。