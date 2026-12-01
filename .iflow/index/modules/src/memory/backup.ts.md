## Responsibility
Creates, lists, prunes, and reads memory file backups.
## Coupled files
src/memory/files.ts
## Contract
Exports BACKUP_DIR, backup entry/result types, create/list/prune/read helpers.
## Invariants
Backup IDs combine a timestamp and the source basename.