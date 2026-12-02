## Responsibility
Creates, lists, prunes and reads memory-file backups under the memory home.
## Coupled files
Imports node:fs/promises, node:path and ./files.js helpers readIfExists and writeAtomic.
## Contract
Exports BACKUP_DIR, BackupEntry, CreateBackupResult, backupDir, createBackup, listBackups, pruneBackups and readBackup.
## Invariants
Backups use memory-backups/<stamp>-<basename>; failures are reported, not thrown; user memory files are never deleted.