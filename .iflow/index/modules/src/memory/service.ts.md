## Responsibility
Provides memory discovery, extraction, rewrite, archive and write operations.
## Coupled files
Uses memory discovery, extraction, backup and session token estimation modules.
## Contract
Exports `MemoryServiceOptions`, write/rewrite/archive results and `MemoryConflictError`.
## Invariants
Managed-section rewrites preserve bullet facts and normalize facts before comparison.