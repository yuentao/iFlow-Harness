## Responsibility
Best-effort backups for memory files under memory-backups. Supports create, list, prune, and read.
## Coupled files
Import outline references memory file helpers; uses Node fs/promises and path.
## Contract
Exports BACKUP_DIR, BackupEntry, CreateBackupResult, backupDir, createBackup, listBackups, pruneBackups, readBackup.
## Invariants
Backup stamps strip colons for Windows. createBackup reports failure instead of throwing. pruneBackups removes only backup copies.