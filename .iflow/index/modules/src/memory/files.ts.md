## Responsibility
File-system helpers for memory: marker constants, memory home resolution, atomic writes, sha256 hashing, fact append/parse/delete.
## Coupled files
`src/memory/maintenance-meta.ts`, `src/memory/service.ts`, `src/memory/maintenance.ts`
## Contract
Exports `MEMORY_MARKER`, `DEFAULT_CONTEXT_FILES`, `memoryHome`, `resolveContextFileNames`, `sha256`, `appendFact`, `parseFacts`, `deleteFacts`, `readIfExists`, `statIfExists`, `writeAtomic`, `isWithin`, `displayPathFor`.
## Invariants
Memory files stay byte-compatible with CLI `save_memory` output. Path checks use `isWithin` with realpath caching.
