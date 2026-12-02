## Responsibility
Backups for memory files so every fact-level edit can be rolled back. Backups live at `<memoryHome>/memory-backups/<stamp>-<basename>`.

## Coupled files
`src/memory/files.js` for `readIfExists` and `writeAtomic`, so backup writes are atomic temp+rename.

## Contract
Exports `BACKUP_DIR`, `BackupEntry`, `CreateBackupResult`, `backupDir`, `createBackup`, `listBackups`, `pruneBackups`, `readBackup`. `createBackup` returns `backupPath: null` plus `error` on failure instead of throwing.

## Invariants
Timestamps are ISO with colons replaced by `-` (Windows forbids `:`). Operations never delete or rewrite user memory files; pruning only removes backup copies. Callers treat a null `backupPath` as fatal before writing.