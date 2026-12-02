## Responsibility
在 memory-backups 目录管理记忆文件备份的创建、列举、读取与按数量裁剪。

## Coupled files
src/memory/files.ts

## Contract
导出 BACKUP_DIR、backupDir、createBackup、listBackups、pruneBackups、readBackup 及结果类型。

## Invariants
文件名去除冒号以兼容 Windows，createBackup 原子写入并只返回结果而不抛异常。