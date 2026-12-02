## Responsibility
Owns workspace memory discovery, read/write, fact append/delete, managed-section rewrites, archives, and backup reads.

## Coupled files
No in-repo imports are shown in the excerpt; uses node:fs/promises and node:path.

## Contract
Exports MemoryService, MemoryConflictError, MemoryServiceOptions, and result interfaces.

## Invariants
Managed edits stay inside MEMORY_MARKER; empty facts are rejected; workspace-external files reject writes.