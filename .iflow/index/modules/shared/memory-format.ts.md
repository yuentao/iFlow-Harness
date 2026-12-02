## Responsibility
记忆文本规则的唯一实现：围栏跟踪、事实归一化、文件末尾归档区追加。零 VSCode / Node 依赖。

## Coupled files
被 `shared/memory-curate.ts` 与 `src/memory/extract.ts` 复用同名导出。

## Contract
导出 ARCHIVED_MARKER、FENCE_LINE、FenceState、createFenceState、advanceFence、normalizeFact、appendArchivedSection。

## Invariants
围栏只在同字符且长度不小于开启标记时关闭；normalizeFact 仅用于查重，不写入磁盘。
