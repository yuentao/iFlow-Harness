## Responsibility
Super 会话归档与子代理 transcript 快照的磁盘读写、指纹校验、恢复分类。

## Coupled files
`src/panel/super-agent.ts`

## Contract
导出 `readSuperSessionArchive`、`writeSuperSessionArchive`、`classifySuperRecovery`、`superSessionsDir`、`superSessionFileName`，以及 transcript 快照读写函数。

## Invariants
写路径经 tmp 文件原子替换；诊断条目上限 `MAX_SUPER_ARCHIVE_DIAGNOSTICS`；`ARCHIVE_VERSION = 1` 控制兼容。