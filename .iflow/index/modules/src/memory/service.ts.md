## Responsibility
Coordinates memory file discovery, extraction, rewrites, and archive operations.

## Coupled files
No coupled files confirmed.

## Contract
Exports MemoryServiceOptions, MemoryWriteResult, MemoryConflictError, RewriteFactsResult, ArchiveFactsResult.

## Invariants
Managed section bounds use MEMORY_MARKER; bullet scans skip fenced code.