# test/memory-backup.test.ts

## Responsibility
Exercises memory backup helpers `createBackup`, `listBackups`, `pruneBackups` and `readBackup` against real temp directories.

## Coupled files
`src/memory/backup.ts` (`backupDir`, `createBackup`, `listBackups`, `pruneBackups`, `readBackup`); node:fs, node:os, node:path.

## Contract
Asserts `<stamp>-<basename>` ids, on-demand directory creation, newest-first listing with sizes, and prune limits.

## Invariants
Each test uses a fresh `mkdtempSync` home under `os.tmpdir()`. `afterAll` removes every recorded directory.