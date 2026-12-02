## Responsibility
归档存储契约测试：读写、删除、文件列举、恢复分类、指纹与诊断裁剪。

## Coupled files
`src/panel/super-store.ts`、`shared/super-agent.ts`；使用 `node:fs`、`node:fs/promises`、`node:os`、`node:path`。

## Contract
覆盖归档读写/删除/列举、`classifySuperRecovery`、两种指纹与 `sanitizeSuperArchiveRecord`。

## Invariants
诊断数量与文本受 `MAX_SUPER_ARCHIVE_DIAGNOSTICS`、`MAX_SUPER_ARCHIVE_DIAGNOSTIC_TEXT` 限制；legacy 归档可读；写入不留下 `.tmp`。