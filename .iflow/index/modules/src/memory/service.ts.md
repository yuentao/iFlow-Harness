## Responsibility
Memory service: UI/commands, fact CRUD, rewrite/archive, extraction, backups, conflict checks.

## Coupled files
- src/memory/files.ts
- src/memory/knowledge.ts

## Contract
Exports service option/result types, MemoryConflictError, MemoryService.

## Invariants
Writes use current hash checks. Managed body edits preserve outside text. Workspace-external files are read-only.