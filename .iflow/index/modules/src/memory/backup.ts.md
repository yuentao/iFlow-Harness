## Responsibility
Creates, lists, prunes, and reads memory backup files under the memory-backups directory.
## Coupled files
src/memory/files.ts.
## Contract
Exports BACKUP_DIR, BackupEntry, CreateBackupResult, backupDir, createBackup, listBackups, pruneBackups, readBackup.
## Invariants
Backup ids combine a timestamp and basename; prune groups by basename and respects keep count.