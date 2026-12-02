## Responsibility
Tests the memory backup module: creating stamped snapshots, listing backups per file, pruning old ones and reading them back.

## Coupled files
`src/memory/backup.ts`

## Contract
Imports `backupDir`, `createBackup`, `listBackups`, `pruneBackups`, `readBackup` from `src/memory/backup.js`. Uses temp home dirs from `mkdtempSync`, cleans up in `afterAll` with `rmSync`.

## Invariants
Backup ids follow `<ISO stamp with dashes>-<basename>` and land under `memory-backups/`. The backup directory is created on demand. `listBackups` returns one file's entries newest first with `at` and `size`. A missing source file still produces a snapshot.
