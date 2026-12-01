## Responsibility
记忆文件备份：创建、列出、修剪与读取备份。

## Coupled files
`src/memory/files.js` 提供 readIfExists 与 writeAtomic。

## Contract
导出 BACKUP_DIR、BackupEntry、CreateBackupResult、backupDir、createBackup、listBackups、pruneBackups、readBackup。

## Invariants
备份目录为 `<memoryHome>/memory-backups`；文件名时间戳去掉冒号；失败返回错误不抛。