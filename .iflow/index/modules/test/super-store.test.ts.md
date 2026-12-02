## Responsibility
覆盖超流体归档持久化：读写、指纹、诊断截断、恢复分类、去重与旧格式兼容。

## Coupled files
`src/panel/super-store.ts`
`shared/super-agent.ts`

## Contract
导入 `readSuperSessionArchive`、`writeSuperSessionArchive`、`deleteSuperSessionArchive`、`listSuperSessionArchiveFiles`、`sanitizeSuperArchiveRecord`、`classifySuperRecovery`、`superArchiveRecordFingerprint`、`superArchiveStoreFingerprint`、`MAX_SUPER_ARCHIVE_DIAGNOSTICS`、`MAX_SUPER_ARCHIVE_DIAGNOSTIC_TEXT`。

## Invariants
诊断数与诊断文本长度受上限截断，超量时保留最后一条。无 `.tmp` 残留。指纹对状态/波次/依赖变化敏感。旧版持久化记录可加载。
