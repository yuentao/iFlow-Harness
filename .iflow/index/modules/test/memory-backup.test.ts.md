## Responsibility
Tests memory backup create, list, prune, and read behavior.

## Coupled files
`src/memory/backup.js`

## Contract
Covers `memory-backups` directory creation, timestamped ids, newest-first listing, and prune limits.

## Invariants
Backup ids use `stamp-basename`; missing backup directories list as empty.