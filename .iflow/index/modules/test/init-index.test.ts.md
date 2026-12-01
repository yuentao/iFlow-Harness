# test/init-index.test.ts

## Responsibility
对 shared/init-index.js 纯函数做单元测试：id 生成、manifest、diff、预算、drift 与卡片校验。

## Coupled files

## Contract
覆盖 makeModuleId、makeSymbolId、parseManifest、migrateManifest、diffIndexEntries、checkManagedPointers。

## Invariants
卡片章节缺失由 missingCardSections 判定；sanitizeCardPathRefs 只保留已知路径。
